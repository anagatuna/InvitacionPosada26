// Edge Function: rsvp → Brevo (correo transaccional)
// Secretos requeridos (Supabase → Edge Functions → Secrets):
//   BREVO_API_KEY        llave de API de Brevo
//   ADMIN_EMAIL          correo que recibe las confirmaciones (y remitente verificado en Brevo)
// Opcionales:
//   BREVO_SENDER_EMAIL   remitente si es distinto de ADMIN_EMAIL
//   SPOTIFY_PLAYLIST_ID  para incluir el botón de la playlist en el correo

import { clientIp, guard, json, rateLimit, readJson, str } from "../_shared/http.ts";
import { borrar, guardar, idsQueRespondieron, porFolio } from "../_shared/registro.ts";
import { INVITADOS } from "../_shared/invitados.ts";
import { adminHtml, adminText, declineHtml, EVENTO, guestHtml, guestText, imagenesPublicadas, saludoPublicado } from "./correos.ts";
import { pngSaludo } from "./saludo.ts";

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const NOMBRE_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.\-]*( [A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.\-]*)+$/;

const FOLIO_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Imagen del saludo para el correo (la piden Gmail, Outlook, etc., sin encabezado Origin). */
async function imagenSaludo(folio: string): Promise<Response> {
  const nada = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!FOLIO_RE.test(folio)) return nada(404);
  try {
    const x = await porFolio(folio);
    if (!x || x.asistencia !== "si" || !x.acompanante) return nada(404);
    const png = await pngSaludo(x.nombre, x.acompanante);
    return new Response(png as BodyInit, {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable", "X-Robots-Tag": "noindex" },
    });
  } catch (e) {
    console.error("saludo", e);
    return nada(503);
  }
}

Deno.serve(async (req) => {
  if (req.method === "GET") {
    const folio = new URL(req.url).searchParams.get("saludo");
    if (folio) return await imagenSaludo(folio);
  }
  const blocked = guard(req);
  if (blocked) return blocked;

  const ip = clientIp(req);
  const body = await readJson(req);
  if (!body) return json(req, 400, { error: "Solicitud inválida." });

  // { action: "lista" } → participantes para el formulario
  if (body.action === "lista") {
    if (!rateLimit(`lista:${ip}`, 120, 60_000)) return json(req, 429, { error: "Demasiadas consultas." });
    let ya = new Set<string>();
    try {
      ya = await idsQueRespondieron();
    } catch (e) {
      console.error("registro: lectura", e); // la lista se muestra igual; el envío sí valida
    }
    return json(req, 200, { personas: INVITADOS.map((p) => ({ ...p, respondio: ya.has(p.id) })) });
  }

  // Margen amplio: varios invitados pueden compartir la IP de la oficina.
  if (!rateLimit(`rsvp:${ip}`, 30, 10 * 60_000)) {
    return json(req, 429, { error: "Demasiados envíos. Intenta más tarde." });
  }

  // Honeypot / envío demasiado rápido: respondemos OK sin hacer nada.
  const t = typeof body.t === "number" ? body.t : 0;
  if (str(body.website, 200) !== "" || t < 2500) {
    return json(req, 200, { ok: true });
  }

  if (body.asistencia !== "si" && body.asistencia !== "no") {
    return json(req, 400, { error: "Dinos si asistirás." });
  }
  const asiste = body.asistencia === "si";
  const correo = str(body.correo, 121).toLowerCase();
  const mensaje = str(body.mensaje, 500);
  const limpio = (v: unknown) => str(v, 80).replace(/\s+/g, " ");
  let nombresInvitados: string[] = [];

  const inv = INVITADOS.find((x) => x.id === body.id);
  if (!inv) return json(req, 400, { error: "Elige tu nombre de la lista." });
  const { id, nombre } = inv;
  const acomp = limpio(body.acompanante);
  if (asiste && acomp) {
    if (inv.lugares < 1) return json(req, 400, { error: "Tu invitación no incluye acompañante." });
    if (!NOMBRE_RE.test(acomp)) return json(req, 400, { error: "Escribe nombre y apellido de tu acompañante." });
    if (acomp.toLowerCase() === nombre.toLowerCase()) return json(req, 400, { error: "El acompañante debe ser otra persona." });
    nombresInvitados = [acomp];
  }
  const invitados = nombresInvitados.length;

  if (correo.length > 120 || correo.includes("..") || !EMAIL_RE.test(correo)) {
    return json(req, 400, { error: "El correo no parece válido." });
  }
  if (!rateLimit(`rsvp-mail:${correo}`, 3, 60 * 60_000) || !rateLimit(`rsvp-id:${id}`, 4, 60 * 60_000)) {
    return json(req, 429, { error: "Ya recibimos varias respuestas tuyas. Intenta en una hora." });
  }

  const apiKey = Deno.env.get("BREVO_API_KEY");
  const admin = Deno.env.get("ADMIN_EMAIL");
  if (!apiKey || !admin) {
    console.error("Faltan secretos BREVO_API_KEY o ADMIN_EMAIL");
    return json(req, 500, { error: "Servicio no configurado." });
  }
  const sender = { name: EVENTO.nombre, email: Deno.env.get("BREVO_SENDER_EMAIL") || admin };
  // Acepta el ID o el link completo de la playlist
  const playlistId = Deno.env.get("SPOTIFY_PLAYLIST_ID")?.trim().replace(/^.*playlist[/:]/, "").replace(/\?.*$/, "");
  const playlistUrl = playlistId ? `https://open.spotify.com/playlist/${encodeURIComponent(playlistId)}` : "";
  const folio = crypto.randomUUID(); // interno: identifica este intento en la tabla (columna pase)
  // Con acompañante: se dibuja su nombre en la imagen; si no se puede, queda la imagen genérica.
  let saludoUrl = "";
  if (asiste && invitados > 0) {
    try {
      await pngSaludo(nombre, nombresInvitados[0]);
      saludoUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/rsvp?saludo=${folio}`;
    } catch (e) {
      console.error("saludo", e);
    }
  }
  const data = { id, folio, saludoUrl, asiste, nombre, correo, mensaje, invitados, nombresInvitados, playlistUrl, imagenes: await imagenesPublicadas(), saludo: await saludoPublicado(id, asiste, invitados > 0) };

  const toAdmin = {
    sender,
    headers: { "X-Entity-Ref-ID": crypto.randomUUID() }, // evita que Gmail agrupe correos
    to: [{ email: admin }],
    replyTo: { email: correo, name: nombre },
    subject: `${asiste ? "✅ Confirmó" : "❌ No asistirá"}: ${nombre}${asiste && invitados ? ` (+${invitados})` : ""}`,
    htmlContent: adminHtml(data),
    textContent: adminText(data),
  };
  const toGuest = {
    sender,
    headers: { "X-Entity-Ref-ID": crypto.randomUUID() }, // evita que Gmail agrupe correos
    to: [{ email: correo, name: nombre }],
    replyTo: { email: admin },
    subject: asiste ? `¡Te esperamos! · ${EVENTO.nombre}` : `Gracias por avisarnos · ${EVENTO.nombre}`,
    htmlContent: asiste ? guestHtml(data) : declineHtml(data),
    textContent: guestText(data),
  };

  // 1) Se aparta el lugar: si ya había respuesta, la base de datos lo impide.
  try {
    const nuevo = await guardar({
      id, nombre, asistencia: asiste ? "si" : "no", acompanante: nombresInvitados.join(", "), correo, mensaje, pase: folio,
    });
    if (!nuevo) {
      return json(req, 409, { error: `Ya tenemos una respuesta de ${nombre}. Si no fuiste tú o quieres cambiarla, avísale a la organización.` });
    }
  } catch (e) {
    console.error("registro: escritura", e);
    return json(req, 503, { error: "No pudimos guardar tu respuesta." });
  }

  // 2) Correo al invitado; si falla se libera el lugar para que pueda reintentar.
  const g = await sendBrevo(apiKey, toGuest);
  if (!g.ok) {
    console.error("Brevo invitado", g.status, g.detail);
    await borrar(id, folio).catch((e) => console.error("registro: borrado", e));
    return json(req, 502, { error: "No pudimos enviar el correo." });
  }
  // 3) Aviso a la organización; si falla, la respuesta ya quedó guardada en la tabla.
  const a = await sendBrevo(apiKey, toAdmin);
  if (!a.ok) {
    console.error("Brevo organización", a.status, a.detail);
  }

  return json(req, 200, { ok: true });
});

async function sendBrevo(apiKey: string, payload: unknown) {
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    return { ok: r.ok, status: r.status, detail: r.ok ? "" : await r.text() };
  } catch (e) {
    return { ok: false, status: 0, detail: String(e) };
  }
}
