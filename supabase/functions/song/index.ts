// Edge Function: song → Spotify (buscar y agregar a la playlist del evento)
// Secretos requeridos (Supabase → Edge Functions → Secrets):
//   SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN, SPOTIFY_PLAYLIST_ID
//
// Acciones (POST JSON):
//   { action: "info" }                    → { playlistUrl }
//   { action: "search", q }               → { tracks: [...] }
//   { action: "add", uri: "spotify:track:…" } → { ok, duplicate }
//   { action: "list" }                    → { name, owner, image, url, total, tracks: [...] }

import { guardarCopia, guardarEspera, leerCopia, tomarTurno } from "../_shared/copia.ts";
import { clientIp, guard, json, rateLimit, readJson, str } from "../_shared/http.ts";

const API = "https://api.spotify.com/v1";
const TRACK_URI = /^spotify:track:[A-Za-z0-9]{22}$/;

let cachedToken: { value: string; exp: number } | null = null;

function env() {
  const id = Deno.env.get("SPOTIFY_CLIENT_ID")?.trim();
  const secret = Deno.env.get("SPOTIFY_CLIENT_SECRET")?.trim();
  const refresh = Deno.env.get("SPOTIFY_REFRESH_TOKEN")?.trim();
  // Acepta el ID o el link completo de la playlist
  const playlist = Deno.env.get("SPOTIFY_PLAYLIST_ID")?.trim().replace(/^.*playlist[/:]/, "").replace(/\?.*$/, "");
  return id && secret && refresh && playlist ? { id, secret, refresh, playlist } : null;
}

async function accessToken(cfg: NonNullable<ReturnType<typeof env>>): Promise<string> {
  if (cachedToken && cachedToken.exp > Date.now() + 30_000) return cachedToken.value;
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(`${cfg.id}:${cfg.secret}`),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: cfg.refresh }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error(`token:${r.status}:${d.error ?? "?"}:${d.error_description ?? ""}`);
  cachedToken = { value: d.access_token, exp: Date.now() + (d.expires_in ?? 3600) * 1000 };
  return cachedToken.value;
}

// Si Spotify pide esperar (429), no se le vuelve a consultar ese tipo de ruta hasta entonces.
const espera = new Map<string, number>();
const ruta = (path: string) => (path.includes("/search") ? "search" : "playlist");
function segundosDeEspera(path: string): number {
  return Math.max(0, Math.ceil(((espera.get(ruta(path)) ?? 0) - Date.now()) / 1000));
}

async function sp(cfg: NonNullable<ReturnType<typeof env>>, path: string, init: RequestInit = {}) {
  const falta = segundosDeEspera(path);
  if (falta > 0 && (init.method ?? "GET") === "GET") {
    return new Response(null, { status: 429, headers: { "Retry-After": String(falta) } });
  }
  const token = await accessToken(cfg);
  const r = await fetch(path.startsWith("http") ? path : API + path, {
    ...init,
    headers: { ...(init.headers || {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (r.status === 401) cachedToken = null;
  if (r.status === 429) {
    const seg = Number(r.headers.get("Retry-After")) || 60;
    espera.set(ruta(path), Date.now() + seg * 1000);
    console.error("Spotify 429", ruta(path), seg);
  }
  return r;
}

type SpImage = { url: string; width?: number };
type SpTrack = {
  uri: string;
  name: string;
  explicit?: boolean;
  duration_ms?: number;
  artists?: { name: string }[];
  album?: { name?: string; images?: SpImage[] };
};

function pickImage(images: SpImage[] = []): string {
  if (!images.length) return "";
  const sorted = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (sorted.find((i) => (i.width ?? 0) >= 60) ?? sorted[sorted.length - 1]).url;
}

async function alreadyInPlaylist(cfg: NonNullable<ReturnType<typeof env>>, uri: string): Promise<boolean> {
  // Si la copia está completa, no hace falta preguntar a Spotify.
  const data = (await leerCopia().catch(() => null))?.data;
  if (data && data.total <= data.tracks.length) {
    return data.tracks.some((t: { uri: string }) => t.uri === uri);
  }
  let url: string | null = `/playlists/${encodeURIComponent(cfg.playlist)}/items?limit=50`;
  for (let page = 0; url && page < 10; page++) {
    const r = await sp(cfg, url);
    if (!r.ok) return false; // si no se puede leer, no bloqueamos el alta
    const d = await r.json();
    // Compatible con el formato nuevo (item) y el anterior (track)
    for (const it of d.items ?? []) {
      if ((it.item ?? it.track)?.uri === uri) return true;
    }
    url = d.next ?? null;
  }
  return false;
}

// ---- Lista de la playlist (para mostrarla en la invitación) ----
const LIST_MAX = 50;
const LIST_TTL = 15_000; // copia en memoria
const FRESCA = 5 * 60_000; // a Spotify se le pregunta como máximo cada 5 minutos, entre todos los visitantes
// deno-lint-ignore no-explicit-any
let listCache: { at: number; data: any } | null = null;
let listEnCurso: Promise<unknown> | null = null;

function playlistSnapshot(cfg: NonNullable<ReturnType<typeof env>>): Promise<unknown> {
  if (listCache && Date.now() - listCache.at < LIST_TTL) return Promise.resolve(listCache.data);
  listEnCurso ??= obtenerLista(cfg).finally(() => (listEnCurso = null));
  return listEnCurso;
}

async function obtenerLista(cfg: NonNullable<ReturnType<typeof env>>) {
  const copia = await leerCopia().catch((e) => (console.error(e), null));
  const ahora = Date.now();
  // Sin acceso a la copia se consulta directo; con copia, solo cuando ya toca y Spotify no pidió esperar.
  const toca = !copia || (Date.parse(copia.espera) < ahora && ahora - Date.parse(copia.intento) > FRESCA);
  if (toca && (!copia || await tomarTurno(FRESCA).catch(() => false))) {
    try {
      const data = await leerPlaylist(cfg);
      if (copia) await guardarCopia(data).catch((e) => console.error(e));
      listCache = { at: Date.now(), data };
      return data;
    } catch (e) {
      console.error("lista", e);
      const seg = segundosDeEspera("/playlists");
      if (copia && seg > 0) await guardarEspera(seg).catch((e) => console.error(e));
    }
  }
  const data = copia?.data ?? listCache?.data;
  if (!data) throw new Error("sin copia");
  listCache = { at: Date.now(), data };
  return data;
}

// deno-lint-ignore no-explicit-any
function fila(t: any, added: string) {
  return {
    uri: t.uri,
    id: t.uri.split(":").pop(),
    name: t.name,
    artists: (t.artists ?? []).map((a: { name: string }) => a.name).join(", "),
    image: pickImage(t.album?.images),
    duration: t.duration_ms ?? 0,
    explicit: !!t.explicit,
    added,
  };
}

// Canciones vistas en búsquedas: evita pedirlas otra vez a Spotify al agregarlas.
const vistas = new Map<string, SpTrack>();

/** Anota la canción recién agregada en la copia, para que se vea al momento. */
async function anotar(cfg: NonNullable<ReturnType<typeof env>>, uri: string) {
  let t: SpTrack | undefined = vistas.get(uri);
  if (!t) {
    const r = await sp(cfg, `/tracks/${uri.split(":").pop()}?market=MX`);
    if (r.ok) t = { ...(await r.json()), uri };
  }
  const data = (await leerCopia())?.data;
  if (!t || !data || data.tracks.some((x: { uri: string }) => x.uri === uri)) return;
  const nueva = {
    ...data,
    total: data.total + 1,
    tracks: [fila(t, new Date().toISOString()), ...data.tracks].slice(0, LIST_MAX),
  };
  await guardarCopia(nueva);
  listCache = { at: Date.now(), data: nueva };
}

async function leerPlaylist(cfg: NonNullable<ReturnType<typeof env>>) {
  const id = encodeURIComponent(cfg.playlist);

  const metaRes = await sp(cfg, `/playlists/${id}?market=MX`);
  if (!metaRes.ok) throw new Error(`meta:${metaRes.status}`);
  const meta = await metaRes.json();
  const primera = meta.items ?? meta.tracks;
  const total: number = primera?.total ?? 0;

  // La primera respuesta ya trae hasta 100 canciones; solo si hay más se pide el final de la lista.
  // deno-lint-ignore no-explicit-any
  let page: { items?: any[] } = { items: (primera?.items ?? []).slice(-LIST_MAX) };
  if (total > 0 && (primera?.items?.length ?? 0) < total) {
    const offset = Math.max(0, total - LIST_MAX);
    const itemsRes = await sp(cfg, `/playlists/${id}/items?limit=${LIST_MAX}&offset=${offset}&market=MX`);
    if (!itemsRes.ok) throw new Error(`items:${itemsRes.status}`);
    page = await itemsRes.json();
  }

  const tracks = ((page.items ?? []) as { added_at?: string; item?: SpTrack; track?: SpTrack }[])
    .map((it) => ({ t: it.item ?? it.track, added: it.added_at ?? "" }))
    .filter((x) => x.t && x.t.uri && x.t.uri.startsWith("spotify:track:"))
    .map(({ t, added }) => fila(t, added))
    .reverse(); // más recientes primero

  const data = {
    name: meta.name ?? "Playlist",
    owner: meta.owner?.display_name ?? "",
    image: (meta.images ?? [])[0]?.url ?? "",
    url: `https://open.spotify.com/playlist/${id}`,
    total,
    tracks,
  };
  listCache = { at: Date.now(), data };
  return data;
}

Deno.serve(async (req) => {
  const blocked = guard(req);
  if (blocked) return blocked;

  const body = await readJson(req, 2_000);
  if (!body) return json(req, 400, { error: "Solicitud inválida." });

  const cfg = env();
  const action = str(body.action, 20);

  if (action === "info") {
    if (!cfg) return json(req, 200, { playlistUrl: null });
    return json(req, 200, { playlistUrl: `https://open.spotify.com/playlist/${encodeURIComponent(cfg.playlist)}` });
  }

  const ip = clientIp(req);
  const honeypot = str(body.website, 200) !== "";

  if (action === "list") {
    if (!rateLimit(`list:${ip}`, 120, 60_000)) return json(req, 429, { error: "Demasiadas consultas." });
    if (!cfg) return json(req, 500, { error: "Servicio no configurado." });
    try {
      return json(req, 200, await playlistSnapshot(cfg));
    } catch (e) {
      console.error("list error", e);
      return json(req, 503, {
        error: "La lista no está disponible por el momento.",
        url: `https://open.spotify.com/playlist/${encodeURIComponent(cfg.playlist)}`,
        espera: segundosDeEspera("/playlists"),
      });
    }
  }

  if (action === "search") {
    if (!rateLimit(`search:${ip}`, 120, 60_000)) return json(req, 429, { error: "Demasiadas búsquedas." });
    const q = str(body.q, 100);
    if (q.length < 2) return json(req, 400, { error: "Escribe al menos 2 letras." });
    if (honeypot) return json(req, 200, { tracks: [] });
    if (!cfg) return json(req, 500, { error: "Servicio no configurado." });

    try {
      const params = new URLSearchParams({ q, type: "track", limit: "8", market: "MX" });
      let r = await sp(cfg, `/search?${params}`);
      // Spotify a veces responde con un error interno (5xx) pasajero: se intenta hasta 3 veces más.
      for (let i = 1; i <= 3 && r.status >= 500; i++) {
        await r.body?.cancel();
        await new Promise((ok) => setTimeout(ok, 350 * i));
        r = await sp(cfg, `/search?${params}`);
      }
      if (!r.ok) {
        const t = await r.text();
        console.error("search", r.status, t);
        return json(req, 502, { error: "Spotify no respondió." });
      }
      const d = await r.json();
      const encontradas = ((d.tracks?.items ?? []) as SpTrack[]).filter(Boolean);
      if (vistas.size > 400) vistas.clear();
      for (const t of encontradas) vistas.set(t.uri, t);
      const tracks = encontradas.map((t) => ({
        uri: t.uri,
        name: t.name,
        artists: (t.artists ?? []).map((a) => a.name).join(", "),
        album: t.album?.name ?? "",
        image: pickImage(t.album?.images),
        explicit: !!t.explicit,
      }));
      return json(req, 200, { tracks });
    } catch (e) {
      console.error("search error", e);
      return json(req, 502, { error: "Spotify no respondió." });
    }
  }

  if (action === "add") {
    if (!rateLimit(`add:${ip}`, 40, 10 * 60_000)) return json(req, 429, { error: "Demasiadas canciones seguidas." });
    const uri = str(body.uri, 60);
    if (!TRACK_URI.test(uri)) return json(req, 400, { error: "Canción inválida." });
    if (honeypot) return json(req, 200, { ok: true, duplicate: false });
    if (!cfg) return json(req, 500, { error: "Servicio no configurado." });

    try {
      if (await alreadyInPlaylist(cfg, uri)) return json(req, 200, { ok: true, duplicate: true });
      const r = await sp(cfg, `/playlists/${encodeURIComponent(cfg.playlist)}/items`, {
        method: "POST",
        body: JSON.stringify({ uris: [uri] }),
      });
      if (!r.ok) {
        console.error("add", r.status, await r.text());
        if (r.status === 429) await guardarEspera(segundosDeEspera("/playlists")).catch((e) => console.error(e));
        return json(req, 502, { error: "No se pudo agregar." });
      }
      await anotar(cfg, uri).catch((e) => console.error("anotar", e)); // la lista la muestra de inmediato
      return json(req, 200, { ok: true, duplicate: false });
    } catch (e) {
      console.error("add error", e);
      return json(req, 502, { error: "No se pudo agregar." });
    }
  }

  return json(req, 400, { error: "Acción desconocida." });
});
