// Última copia de la playlist en la tabla privada public.playlist_copia (una sola fila).

// deno-lint-ignore no-explicit-any
export type Copia = { data: any | null; intento: string; espera: string };

async function rest(query: string, init: RequestInit = {}, prefer = "return=minimal"): Promise<Response> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("sin credenciales internas");
  const r = await fetch(`${url}/rest/v1/playlist_copia?id=eq.lista${query}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: prefer },
  });
  if (!r.ok) throw new Error(`copia ${r.status} ${await r.text()}`);
  return r;
}

export async function leerCopia(): Promise<Copia | null> {
  return (await (await rest("&select=data,intento,espera")).json())[0] ?? null;
}

/** true si a esta llamada le toca consultar a Spotify (solo una lo logra cada `ms`). */
export async function tomarTurno(ms: number): Promise<boolean> {
  const antes = new Date(Date.now() - ms).toISOString();
  const r = await rest(`&intento=lt.${antes}&select=id`, {
    method: "PATCH",
    body: JSON.stringify({ intento: new Date().toISOString() }),
  }, "return=representation");
  return (await r.json()).length > 0;
}

export async function guardarCopia(data: unknown): Promise<void> {
  await rest("", { method: "PATCH", body: JSON.stringify({ data }) });
}

export async function guardarEspera(segundos: number): Promise<void> {
  await rest("", { method: "PATCH", body: JSON.stringify({ espera: new Date(Date.now() + segundos * 1000).toISOString() }) });
}
