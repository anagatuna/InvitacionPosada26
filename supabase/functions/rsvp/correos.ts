// Plantillas de correo con el diseño de la invitación.
//
// Tema oscuro: Gmail y Outlook invierten colores por su cuenta y ninguna etiqueta lo impide siempre.
// Por eso lo fijo va en imágenes opacas (no se invierten) y el texto variable lleva protecciones:
//   · "light only"          → Apple Mail
//   · [data-ogsc/ogsb]      → Outlook.com y sus apps
//   · u + .body + mezcla    → Gmail
// Base para Hotmail/Outlook: tablas con bgcolor, colores sólidos y estilos en línea.

import { esc } from "../_shared/http.ts";

export const EVENTO = {
  nombre: "Posada Desarrollo 2026",
  fecha: "Sábado 19 de diciembre de 2026",
  hora: "6:00 PM – 1:00 AM",
  lugar: "Paseo Murazano 3577",
  lugar2: "Lomas del Paseo Residencial, Sector II",
  mapa: "https://maps.app.goo.gl/GyfLFKH36MazwqAb8",
  invitacion: "https://anagatuna.github.io/InvitacionPosada26/",
  dress: "Fancy / Elegante",
};

const GCAL =
  "https://calendar.google.com/calendar/render?" +
  new URLSearchParams({
    action: "TEMPLATE",
    text: EVENTO.nombre,
    details: `Dress code: ${EVENTO.dress}\nMapa: ${EVENTO.mapa}`,
    location: `${EVENTO.lugar}, ${EVENTO.lugar2}`,
    ctz: "America/Monterrey",
  }).toString() +
  "&dates=20261220T000000Z/20261220T070000Z";

export type Data = {
  asiste: boolean;
  nombre: string;
  correo: string;
  mensaje: string;
  invitados: number;
  nombresInvitados: string[];
  playlistUrl: string;
  imagenes: boolean; // false = las imágenes no están publicadas: se usa texto
};

const C = {
  bg: "#1a0509",
  card: "#3d0f19",
  gold: "#c9a24a",
  goldLight: "#ecd79a",
  white: "#ffffff",
};
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "Andika, 'Segoe UI', Verdana, Arial, sans-serif";
const IMG = EVENTO.invitacion + "assets/img/";
const ARCHIVOS = ["correo-si.jpg", "correo-no.jpg", "correo-nueva.jpg", "correo-detalles.jpg", "correo-mapa.png", "correo-calendario.png", "correo-playlist.png", "correo-invitacion.png"];

// Comprueba (y recuerda) que las imágenes de los correos estén publicadas.
let imagenes: { ok: boolean; hasta: number } | null = null;
export async function imagenesPublicadas(): Promise<boolean> {
  if (imagenes && imagenes.hasta > Date.now()) return imagenes.ok;
  let ok = false;
  try {
    const r = await Promise.all(ARCHIVOS.map((n) => fetch(IMG + n, { method: "HEAD", signal: AbortSignal.timeout(3000) })));
    ok = r.every((x) => x.ok);
  } catch {
    ok = false;
  }
  imagenes = { ok, hasta: Date.now() + (ok ? 3_600_000 : 60_000) };
  return ok;
}

// Se repite en línea y en <style>: así el fondo se conserva donde el cliente sí lee estilos.
const ESTILOS = `
:root{color-scheme:light only;supported-color-schemes:light only}
.bg{background-color:${C.bg} !important}.card{background-color:${C.card} !important}
u + .body .bg{background-image:linear-gradient(${C.bg},${C.bg}) !important}
u + .body .card{background-image:linear-gradient(${C.card},${C.card}) !important}
u + .body .m1{background:#000;mix-blend-mode:screen}
u + .body .m2{background:#000;mix-blend-mode:difference}
[data-ogsb] .bg{background-color:${C.bg} !important}[data-ogsb] .card{background-color:${C.card} !important}
[data-ogsc] .t{color:${C.white} !important}[data-ogsc] .g{color:${C.goldLight} !important}
`;

/** Texto variable: siempre blanco. La protección contra la inversión va en panel(). */
function texto(html: string, px = 17, align = "center"): string {
  return `<div class="t" style="font-family:${SANS};font-size:${px}px;line-height:${px + 10}px;color:${C.white};text-align:${align};word-break:break-word;">${html}</div>`;
}

function imagen(archivo: string, alt: string, ancho: number, alto: number, px = 26): string {
  return `<img src="${IMG}${archivo}" width="${ancho}" height="${alto}" alt="${esc(alt)}" border="0" style="display:block;margin:0 auto;width:100%;max-width:${ancho}px;height:auto;border:0;outline:none;font-family:${SERIF};font-size:${px}px;line-height:${px + 8}px;color:${C.goldLight};text-align:center;">`;
}

function encabezado(d: Data, archivo: string, titulo: string): string {
  if (d.imagenes) return imagen(archivo, `${EVENTO.nombre}. ${titulo}`, 600, 470);
  return `<div style="padding:26px 10px 20px;text-align:center;font-family:${SERIF};font-style:italic;color:${C.goldLight};" class="g"><div style="font-size:36px;line-height:44px;">${esc(EVENTO.nombre)}</div><div style="font-size:26px;line-height:40px;">${esc(titulo)}</div></div>`;
}

/** Panel guindo con doble línea dorada. */
function panel(contenido: string, padding = "20px 18px"): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px;"><tr><td style="padding:0 10px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" class="card" style="background-color:${C.card};border:2px solid ${C.gold};"><tr><td style="padding:5px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" class="card" style="background-color:${C.card};border:1px solid ${C.gold};"><tr><td class="card" style="padding:0;"><div class="m1"><div class="m2" style="padding:${padding};">
${contenido}
</div></div></td></tr></table>
</td></tr></table>
</td></tr></table>`;
}

function boton(d: Data, href: string, archivo: string, label: string, dorado = false): string {
  const dentro = d.imagenes
    ? `<a href="${esc(href)}" target="_blank" style="display:block;color:${C.goldLight};text-decoration:none;">${imagen(archivo, label, 320, 58, 17)}</a>`
    : `<table role="presentation" width="280" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td align="center" bgcolor="${dorado ? C.gold : C.card}" style="background-color:${dorado ? C.gold : C.card};border:1px solid ${C.gold};padding:14px 10px;"><a href="${esc(href)}" target="_blank" style="display:block;font-family:${SANS};font-size:16px;line-height:20px;font-weight:bold;color:${dorado ? C.bg : C.goldLight};text-decoration:none;">${esc(label)}</a></td></tr></table>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding:0 10px 12px;">${dentro}</td></tr></table>`;
}

function detalles(d: Data): string {
  const alt = `Fecha: ${EVENTO.fecha}, ${EVENTO.hora}. Lugar: ${EVENTO.lugar}, ${EVENTO.lugar2}. Dress code: ${EVENTO.dress}. Quesos, champagne, vinos y minijuegos.`;
  if (d.imagenes) return `<div style="padding:0 0 18px;">${imagen("correo-detalles.jpg", alt, 600, 590, 17)}</div>`;
  return panel(filas([
    ["Fecha", `${EVENTO.fecha}<br>${EVENTO.hora}`],
    ["Lugar", `${EVENTO.lugar}<br>${EVENTO.lugar2}`],
    ["Dress code", EVENTO.dress],
    ["Para la ocasión", "Quesos, champagne, vinos y minijuegos"],
  ]), "6px 12px");
}

function filas(datos: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${
    datos.map(([l, v], i) => {
      const b = i ? `border-top:1px solid #8a8a8a;` : "";
      return `<tr><td valign="top" width="38%" style="padding:11px 6px;${b}">${texto(esc(l), 15, "left")}</td><td valign="top" style="padding:11px 8px;${b}">${texto(v, 16, "left")}</td></tr>`;
    }).join("")
  }</table>`;
}

function shell(preheader: string, contenido: string): string {
  return `<!DOCTYPE html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml" style="color-scheme:light only;">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(EVENTO.nombre)}</title>
<style>${ESTILOS}</style>
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Andika:wght@400;700&display=swap" rel="stylesheet"><!--<![endif]-->
<!--[if mso]><style>table,td{border-collapse:collapse;mso-table-lspace:0;mso-table-rspace:0}*{font-family:Verdana,Arial,sans-serif !important}</style><![endif]-->
</head>
<body class="body" style="margin:0;padding:0;background-color:${C.bg};" bgcolor="${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${C.bg};">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" class="bg" style="background-color:${C.bg};">
<tr><td align="center" class="bg" style="padding:0 0 20px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" class="bg" style="max-width:600px;background-color:${C.bg};">
<tr><td align="center" class="bg">
${contenido}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

const primero = (n: string) => esc(n.split(" ")[0]);
const lineas = (m: string) => esc(m).replace(/\n/g, "<br>");

export function guestHtml(d: Data): string {
  return shell("Tu asistencia quedó confirmada. ¡Te esperamos!", `
${encabezado(d, "correo-si.jpg", "¡Te esperamos!")}
${panel(
    texto(`<b>${primero(d.nombre)}</b>, tu asistencia quedó confirmada.`) +
      (d.invitados ? texto(`Vienes con <b>${d.nombresInvitados.map(esc).join(", ")}</b>.`) : "") +
      (d.mensaje ? texto(`<br>Tu mensaje:<br>${lineas(d.mensaje)}`, 15) : ""),
  )}
${detalles(d)}
${boton(d, EVENTO.mapa, "correo-mapa.png", "Ver mapa", true)}
${boton(d, GCAL, "correo-calendario.png", "Agregar al calendario")}
${d.playlistUrl ? boton(d, d.playlistUrl, "correo-playlist.png", "Escuchar la playlist") : ""}
${boton(d, EVENTO.invitacion, "correo-invitacion.png", "Ver la invitación")}`);
}

export function declineHtml(d: Data): string {
  return shell("Gracias por avisarnos.", `
${encabezado(d, "correo-no.jpg", "Te extrañaremos")}
${panel(
    texto(`Gracias por avisarnos, <b>${primero(d.nombre)}</b>. Lamentamos que no puedas acompañarnos esta vez.`) +
      texto("<br>Si cambian tus planes, responde a este correo. ¡Felices fiestas!", 16),
  )}
${boton(d, EVENTO.invitacion, "correo-invitacion.png", "Ver la invitación")}`);
}

export function adminHtml(d: Data): string {
  return shell(`${d.nombre} ${d.asiste ? "confirmó" : "no asistirá"}`, `
${encabezado(d, "correo-nueva.jpg", "Nueva respuesta")}
${panel(
    filas([
      ["¿Viene?", d.asiste ? "<b>Sí</b>" : "<b>No</b>"],
      ["Nombre", esc(d.nombre)],
      ["Correo", esc(d.correo)],
      ["Acompañante", d.nombresInvitados.map(esc).join("<br>") || "—"],
      ["Total de personas", d.asiste ? String(1 + d.invitados) : "0"],
      ["Mensaje o restricción", d.mensaje ? lineas(d.mensaje) : "—"],
    ]),
    "6px 12px",
  )}`);
}

export function adminText(d: Data): string {
  return [
    `RSVP — ${EVENTO.nombre}`,
    `¿Viene?: ${d.asiste ? "Sí" : "No"}`,
    `Nombre: ${d.nombre}`,
    `Correo: ${d.correo}`,
    `Acompañante: ${d.nombresInvitados.join(", ") || "—"}`,
    `Mensaje: ${d.mensaje || "—"}`,
  ].filter(Boolean).join("\n");
}

export function guestText(d: Data): string {
  if (!d.asiste) {
    return `Gracias, ${d.nombre}, por avisarnos que no podrás acompañarnos en la ${EVENTO.nombre}. Si cambian tus planes, responde a este correo.\n${EVENTO.invitacion}`;
  }
  return [
    `¡Te esperamos! — ${EVENTO.nombre}`,
    "Tu asistencia quedó confirmada.",
    `Invitado: ${d.nombre}`,
    d.invitados ? `Acompañante: ${d.nombresInvitados.join(", ")}` : "",
    `Fecha: ${EVENTO.fecha}, ${EVENTO.hora}`,
    `Lugar: ${EVENTO.lugar}, ${EVENTO.lugar2}`,
    `Mapa: ${EVENTO.mapa}`,
    `Dress code: ${EVENTO.dress}`,
    `Calendario: ${GCAL}`,
    d.playlistUrl ? `Playlist: ${d.playlistUrl}` : "",
  ].filter(Boolean).join("\n");
}
