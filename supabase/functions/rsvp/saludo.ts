// Dibuja el saludo del correo con el nombre del acompañante, con la letra de la página (Andika).
// Se sirve en GET …/rsvp?saludo=<folio>; el folio es aleatorio y solo aparece en el correo del invitado.

import { esc } from "../_shared/http.ts";

const ANCHO = 1200;
const ALTO = 300;
// Juego fijo de letras: los nombres de los invitados nunca se envían a Google.
const LETRAS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz ,.'’-ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ";
const WASM = "https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm";

// deno-lint-ignore no-explicit-any
let motor: Promise<{ Resvg: any; fuentes: Uint8Array[] }> | null = null;
function cargar() {
  motor ??= (async () => {
    const [mod, css] = await Promise.all([
      import("npm:@resvg/resvg-wasm@2.6.2"),
      pedir(`https://fonts.googleapis.com/css2?family=Andika:wght@400;700&text=${encodeURIComponent(LETRAS)}`).then((r) => r.text()),
    ]);
    const urls = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]);
    if (urls.length < 2) throw new Error("tipografía no disponible");
    const [fuentes] = await Promise.all([
      Promise.all(urls.map(async (u) => new Uint8Array(await (await pedir(u)).arrayBuffer()))),
      mod.initWasm(pedir(WASM)),
    ]);
    return { Resvg: mod.Resvg, fuentes };
  })().catch((e) => {
    motor = null; // se reintenta en la siguiente llamada
    throw e;
  });
  return motor;
}
async function pedir(url: string): Promise<Response> {
  const r = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Deno" } });
  if (!r.ok) throw new Error(`${r.status} ${new URL(url).host}`);
  return r;
}

export function svgSaludo(nombre: string, acompanante: string): string {
  const px = (largo: number) => Math.min(46, Math.floor(1060 / (largo * 0.56)));
  const primero = nombre.split(" ")[0];
  const l1 = px(primero.length + 32);
  const l2 = px(acompanante.length + 11);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">
<defs>
<linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3e2ae"/><stop offset=".25" stop-color="#a8822f"/><stop offset=".5" stop-color="#ecd79a"/><stop offset=".75" stop-color="#8c6239"/><stop offset="1" stop-color="#e0c27a"/></linearGradient>
<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="600" cy="4" r="800"><stop offset="0" stop-color="#5a1727"/><stop offset=".5" stop-color="#3a0d18"/><stop offset="1" stop-color="#24070d"/></radialGradient>
</defs>
<rect width="${ANCHO}" height="${ALTO}" fill="#1a0509"/>
<rect x="20" y="4" width="1160" height="272" fill="url(#o)"/>
<rect x="24" y="8" width="1152" height="264" fill="url(#g)"/>
<rect x="36" y="20" width="1128" height="240" fill="none" stroke="#c9a24a" stroke-width="2"/>
<text x="600" y="124" text-anchor="middle" font-family="Andika" font-size="${l1}" fill="#f6efe2" xml:space="preserve"><tspan font-weight="700" fill="#ecd79a">${esc(primero)}</tspan>, tu asistencia quedó confirmada.</text>
<text x="600" y="188" text-anchor="middle" font-family="Andika" font-size="${l2}" fill="#d8ccb2" xml:space="preserve">Vienes con <tspan font-weight="700" fill="#ecd79a">${esc(acompanante)}</tspan>.</text>
</svg>`;
}

const hechas = new Map<string, Uint8Array>();
export async function pngSaludo(nombre: string, acompanante: string): Promise<Uint8Array> {
  const clave = `${nombre}|${acompanante}`;
  const previa = hechas.get(clave);
  if (previa) return previa;
  const { Resvg, fuentes } = await cargar();
  const r = new Resvg(svgSaludo(nombre, acompanante), {
    font: { fontBuffers: fuentes, defaultFontFamily: "Andika", loadSystemFonts: false },
  });
  const png: Uint8Array = r.render().asPng();
  if (hechas.size > 30) hechas.clear();
  hechas.set(clave, png);
  return png;
}
