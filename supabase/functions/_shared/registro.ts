// Registro de respuestas en la tabla privada public.respuestas.
// SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta Supabase; no hay que crearlos.

export type Respuesta = {
  id: string;
  nombre: string;
  asistencia: "si" | "no";
  acompanante: string;
  correo: string;
  mensaje: string;
  pase: string;
};

async function rest(query: string, init: RequestInit = {}): Promise<Response> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("sin credenciales internas");
  return await fetch(`${url}/rest/v1/respuestas${query}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
  });
}

export async function idsQueRespondieron(): Promise<Set<string>> {
  const r = await rest("?select=id");
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return new Set(((await r.json()) as { id: string }[]).map((x) => x.id));
}

/** true = guardada; false = esa persona ya había respondido. */
export async function guardar(x: Respuesta): Promise<boolean> {
  const r = await rest("", { method: "POST", body: JSON.stringify(x) });
  if (r.status === 409) return false;
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return true;
}

/** Datos para dibujar el saludo del correo. */
export async function porFolio(folio: string): Promise<{ nombre: string; asistencia: string; acompanante: string } | null> {
  const r = await rest(`?select=nombre,asistencia,acompanante&pase=eq.${encodeURIComponent(folio)}&limit=1`);
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return (await r.json())[0] ?? null;
}

/** Libera el lugar solo si la fila es de este mismo intento. */
export async function borrar(id: string, pase: string): Promise<void> {
  const r = await rest(`?id=eq.${encodeURIComponent(id)}&pase=eq.${encodeURIComponent(pase)}`, { method: "DELETE" });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
}
