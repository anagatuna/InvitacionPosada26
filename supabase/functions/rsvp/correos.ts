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
  hora: "6:00 PM",
  bebida: "Te invitamos a traer tu bebida y tu termo personal.",
  nota: "Si gustas quedarte a dormir, hay espacio disponible.",
  lugar: "Paseo Murazano 3577",
  lugar2: "Lomas del Paseo Residencial, Sector II",
  mapa: "https://www.google.com/maps/search/?api=1&query=Paseo%20Murazano%203577%2C%20Lomas%20del%20Paseo%2C%20Monterrey%2C%20N.L.",
  invitacion: "https://anagatuna.github.io/InvitacionPosada26/",
  dress: "Fancy / Elegante",
};

const GCAL =
  "https://calendar.google.com/calendar/render?" +
  new URLSearchParams({
    action: "TEMPLATE",
    text: EVENTO.nombre,
    details: `Dress code: ${EVENTO.dress}\nMapa: ${EVENTO.mapa}`,
    location: `${EVENTO.lugar}, Lomas del Paseo, Monterrey, N.L.`,
    ctz: "America/Monterrey",
  }).toString() +
  "&dates=20261220T000000Z/20261220T070000Z";

export type Data = {
  id: string;
  folio: string; // hace único cada correo
  asiste: boolean;
  nombre: string;
  correo: string;
  mensaje: string;
  invitados: number;
  nombresInvitados: string[];
  playlistUrl: string;
  imagenes: boolean; // false = las imágenes no están publicadas: se usa texto
  saludoUrl: string; // imagen con el nombre del acompañante ("" = usar la genérica)
  saludo: boolean; // true = existe la imagen con el saludo de esta persona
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
const ARCHIVOS = ["correo-si.jpg", "correo-no.jpg", "correo-nueva.jpg", "correo-evento3.jpg", "correo-m-mapa.jpg", "correo-m-calendario.jpg", "correo-m-playlist.jpg", "correo-m-invitacion.jpg"];

// Comprueba (y recuerda) qué imágenes están publicadas.
const vistas = new Map<string, { ok: boolean; hasta: number }>();
async function publicada(archivo: string): Promise<boolean> {
  const v = vistas.get(archivo);
  if (v && v.hasta > Date.now()) return v.ok;
  let ok = false;
  try {
    ok = (await fetch(IMG + archivo, { method: "HEAD", signal: AbortSignal.timeout(3000) })).ok;
  } catch {
    ok = false;
  }
  vistas.set(archivo, { ok, hasta: Date.now() + (ok ? 3_600_000 : 60_000) });
  return ok;
}
export async function imagenesPublicadas(): Promise<boolean> {
  return (await Promise.all(ARCHIVOS.map(publicada))).every(Boolean);
}
export function saludoPublicado(id: string, asiste: boolean, acompanante: boolean): Promise<boolean> {
  return publicada(archivoSaludo(id, asiste, acompanante));
}
function archivoSaludo(id: string, asiste: boolean, acompanante: boolean): string {
  return `correo-p-${id}-${asiste ? (acompanante ? "si2" : "si") : "no"}.jpg`;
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

function imagen(archivo: string, // nombre en assets/img o URL completa
  alt: string, ancho: number, alto: number, px = 26): string {
  return `<img src="${archivo.startsWith("https://") ? esc(archivo) : IMG + archivo}" width="${ancho}" height="${alto}" alt="${esc(alt)}" border="0" style="display:block;margin:0 auto;width:100%;max-width:${ancho}px;height:auto;border:0;outline:none;font-family:${SERIF};font-size:${px}px;line-height:${px + 8}px;color:${C.goldLight};text-align:center;">`;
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

type Enlace = { href: string; archivo: string; label: string };

/** Enlaces como medallones redondos, dos por renglón (o uno centrado). Sin imágenes: lista de texto. */
function enlaces(d: Data, lista: Enlace[]): string {
  if (!d.imagenes) {
    return panel(lista.map((e) =>
      `<div class="t" style="padding:8px 0;text-align:center;"><a href="${esc(e.href)}" target="_blank" class="t" style="font-family:${SANS};font-size:17px;line-height:26px;color:${C.white};text-decoration:underline;">${esc(e.label)}</a></div>`
    ).join(""));
  }
  let html = "";
  for (let i = 0; i < lista.length; i += 2) {
    const par = lista.slice(i, i + 2);
    html += `<table role="presentation" width="${par.length * 50}%" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>${
      par.map((e, k) =>
        `<td width="${100 / par.length}%" align="center" valign="top" style="padding:0 0 14px;"><a href="${esc(e.href)}" target="_blank" title="${esc(e.label)}" style="display:block;color:${C.goldLight};text-decoration:none;">${imagen(e.archivo, e.label, 300, 215, 18)}</a>${unico(d, `${i + k}`)}</td>`
      ).join("")
    }</tr></table>`;
  }
  return html;
}

/** Texto invisible y distinto en cada correo: Gmail oculta (•••) lo que se repite entre mensajes. */
function unico(d: Data, n: string): string {
  return `<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${C.bg};">${d.folio}-${n}</div>`;
}

function detalles(d: Data): string {
  const alt = `Fecha: ${EVENTO.fecha}, ${EVENTO.hora}. Lugar: ${EVENTO.lugar}, ${EVENTO.lugar2}. Dress code: ${EVENTO.dress}. Quesos selectos y champagne para el brindis. ${EVENTO.bebida} ${EVENTO.nota}`;
  if (d.imagenes) return `<div style="padding:0 0 18px;">${imagen("correo-evento3.jpg", alt, 600, 630, 17)}</div>`;
  return panel(filas([
    ["Fecha", `${EVENTO.fecha}<br>${EVENTO.hora}`],
    ["Lugar", `${EVENTO.lugar}<br>${EVENTO.lugar2}`],
    ["Dress code", EVENTO.dress],
    ["Para la ocasión", `Quesos selectos y champagne para el brindis<br>${EVENTO.bebida}`],
  ]) + texto(`<i>${EVENTO.nota}</i>`, 12), "6px 12px 10px");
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

const lineas = (m: string) => esc(m).replace(/\n/g, "<br>");

/** Saludo: imagen por persona (misma letra que la página) o, si falta, texto. */
function saludo(d: Data): string {
  const n = d.nombre.split(" ")[0];
  const con = d.asiste && d.invitados > 0;
  const lineasTxt = d.asiste
    ? [`${n}, tu asistencia quedó confirmada.`, ...(con ? [`Vienes con ${d.nombresInvitados.join(", ")}.`] : [])]
    : [`Gracias por avisarnos, ${n}.`, "Lamentamos que no puedas acompañarnos.", "Si cambian tus planes, responde a este correo."];
  if (d.imagenes && d.saludoUrl) return imagen(d.saludoUrl, lineasTxt.join(" "), 600, 150, 18);
  if (d.imagenes && d.saludo) {
    return imagen(archivoSaludo(d.id, d.asiste, con), lineasTxt.join(" "), 600, d.asiste ? (con ? 150 : 118) : 182, 18);
  }
  return panel(lineasTxt.map((l) => texto(esc(l))).join(""));
}

export function guestHtml(d: Data): string {
  return shell("Tu asistencia quedó confirmada. ¡Te esperamos!", `
${encabezado(d, "correo-si.jpg", "¡Te esperamos!")}
${saludo(d)}
${unico(d, "d")}
${detalles(d)}
${enlaces(d, [
    { href: EVENTO.mapa, archivo: "correo-m-mapa.jpg", label: "Ver mapa" },
    { href: GCAL, archivo: "correo-m-calendario.jpg", label: "Agregar al calendario" },
    ...(d.playlistUrl ? [{ href: d.playlistUrl, archivo: "correo-m-playlist.jpg", label: "Escuchar la playlist" }] : []),
    { href: EVENTO.invitacion, archivo: "correo-m-invitacion.jpg", label: "Ver la invitación" },
  ])}`);
}

export function declineHtml(d: Data): string {
  return shell("Gracias por avisarnos.", `
${encabezado(d, "correo-no.jpg", "Te extrañaremos")}
${saludo(d)}
${enlaces(d, [{ href: EVENTO.invitacion, archivo: "correo-m-invitacion.jpg", label: "Ver la invitación" }])}`);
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
    EVENTO.bebida,
    EVENTO.nota,
    `Calendario: ${GCAL}`,
    d.playlistUrl ? `Playlist: ${d.playlistUrl}` : "",
  ].filter(Boolean).join("\n");
}
