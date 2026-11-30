// Plantillas de correo con el diseño de la invitación.
// Reglas para Hotmail/Outlook: tablas con bgcolor, colores sólidos y estilos en línea.
// Los títulos en cursiva son imágenes; si no cargan, se ve el texto alternativo.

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
  pase: string;
  playlistUrl: string;
  imagenes: boolean; // false = las imágenes no están publicadas: se usa texto
};

const C = {
  bg: "#1a0509",
  card: "#3d0f19",
  deep: "#24070d",
  line: "#6b3a2a",
  gold: "#c9a24a",
  goldLight: "#ecd79a",
  cream: "#f6efe2",
  text: "#efe6d2",
  muted: "#c9bda3",
};
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "Andika, 'Segoe UI', Verdana, Arial, sans-serif";
const IMG = EVENTO.invitacion + "assets/img/";

// Comprueba (y recuerda) que las imágenes de los correos estén publicadas.
let imagenes: { ok: boolean; hasta: number } | null = null;
export async function imagenesPublicadas(): Promise<boolean> {
  if (imagenes && imagenes.hasta > Date.now()) return imagenes.ok;
  let ok = false;
  try {
    const r = await Promise.all(["portada", "pase", "gracias", "aviso"].map((n) =>
      fetch(`${IMG}correo-${n}.png`, { method: "HEAD", signal: AbortSignal.timeout(3000) })
    ));
    ok = r.every((x) => x.ok);
  } catch {
    ok = false;
  }
  imagenes = { ok, hasta: Date.now() + (ok ? 3_600_000 : 60_000) };
  return ok;
}

function titulo(d: Data, archivo: string, texto: string, ancho: number, alto: number, px: number): string {
  const estilo = `font-family:${SERIF};font-style:italic;font-size:${px}px;line-height:${px + 8}px;color:${C.goldLight};`;
  if (!d.imagenes) return `<div align="center" style="${estilo}padding:8px 0;text-align:center;">${esc(texto)}</div>`;
  return `<div align="center" style="text-align:center;"><img src="${IMG}correo-${archivo}.png" width="${ancho}" height="${alto}" alt="${esc(texto)}" border="0" style="display:block;margin:0 auto;width:100%;max-width:${ancho}px;height:auto;border:0;${estilo}text-align:center;"></div>`;
}

/** Esquinas con rombo, como las tarjetas de la página. */
function esquinas(): string {
  const r = (align: string) => `<td align="${align}" width="50%" style="padding:3px 7px;font-family:Arial,sans-serif;font-size:11px;line-height:12px;color:${C.gold};">&#9670;</td>`;
  return `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${r("left")}${r("right")}</tr></table></td></tr>`;
}

function shell(d: Data, preheader: string, contenido: string): string {
  return `<!DOCTYPE html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(EVENTO.nombre)}</title>
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Andika:wght@400;700&display=swap" rel="stylesheet"><!--<![endif]-->
<!--[if mso]><style>table,td{border-collapse:collapse;mso-table-lspace:0;mso-table-rspace:0}*{font-family:Verdana,Arial,sans-serif !important}</style><![endif]-->
</head>
<body style="margin:0;padding:0;background-color:${C.bg};" bgcolor="${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${C.bg};">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background-color:${C.bg};">
<tr><td align="center" style="padding:24px 10px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td align="center" style="padding:0 0 18px;">${titulo(d, "portada", "Posada Desarrollo 2026", 520, 330, 34)}</td></tr>
<tr><td bgcolor="${C.card}" style="background-color:${C.card};border:2px solid ${C.gold};padding:6px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" style="background-color:${C.card};border:1px solid ${C.gold};">
${esquinas()}
<tr><td style="padding:10px 18px 14px;">
${contenido}
</td></tr>
${esquinas()}
</table>
</td></tr>
<tr><td align="center" style="padding:22px 12px 6px;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">
<span style="color:${C.gold};">&#9670;</span>&nbsp; <a href="${EVENTO.invitacion}" target="_blank" style="color:${C.goldLight};text-decoration:underline;">Ver la invitación</a> &nbsp;<span style="color:${C.gold};">&#9670;</span>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

function parrafo(html: string): string {
  return `<p style="margin:0 0 20px;text-align:center;font-family:${SANS};font-size:16px;line-height:26px;color:${C.text};">${html}</p>`;
}

function boton(href: string, label: string, dorado = true): string {
  const bg = dorado ? C.gold : C.deep;
  const color = dorado ? C.bg : C.goldLight;
  return `<table role="presentation" width="260" cellpadding="0" cellspacing="0" border="0" align="center" style="width:260px;margin:0 auto 12px;">
<tr><td align="center" bgcolor="${bg}" style="background-color:${bg};border:1px solid ${dorado ? C.goldLight : C.gold};padding:4px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="border:1px solid ${dorado ? "#8c6239" : C.line};padding:12px 10px;">
<a href="${esc(href)}" target="_blank" style="display:block;font-family:${SANS};font-size:15px;line-height:18px;font-weight:bold;color:${color};text-decoration:none;">${esc(label)}</a>
</td></tr></table>
</td></tr></table>`;
}

function fila(label: string, valor: string): string {
  return `<tr>
<td valign="top" width="36%" style="padding:12px 8px 12px 14px;border-top:1px solid ${C.line};font-family:${SANS};font-size:14px;line-height:22px;color:${C.gold};">${esc(label)}</td>
<td valign="top" style="padding:12px 14px 12px 8px;border-top:1px solid ${C.line};font-family:${SANS};font-size:16px;line-height:22px;color:${C.cream};word-break:break-word;">${valor}</td>
</tr>`;
}

function panel(filas: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.deep}" style="background-color:${C.deep};border:1px solid ${C.gold};margin:0 0 22px;">
${filas}
</table>`;
}

const primero = (n: string) => esc(n.split(" ")[0]);

export function guestHtml(d: Data): string {
  return shell(d, `Tu asistencia está confirmada. Pase ${d.pase}.`, `
${titulo(d, "pase", "Pase Digital", 300, 92, 34)}
${parrafo(`¡Te esperamos, <b style="color:${C.goldLight};">${primero(d.nombre)}</b>!<br>Tu asistencia quedó confirmada. Presenta este pase al llegar.`)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.deep}" style="background-color:${C.deep};border:2px dashed ${C.gold};margin:0 0 14px;">
<tr><td align="center" style="padding:16px 10px;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">Admisión<br><span style="font-size:28px;line-height:38px;font-weight:bold;letter-spacing:4px;color:${C.goldLight};">${esc(d.pase)}</span></td></tr>
</table>
${panel(
    fila("Invitado", `<b>${esc(d.nombre)}</b>`) +
      (d.invitados ? fila("Acompañante", d.nombresInvitados.map(esc).join("<br>")) : "") +
      fila("Fecha", `${EVENTO.fecha}<br>${EVENTO.hora}`) +
      fila("Lugar", `${EVENTO.lugar}<br>${EVENTO.lugar2}`) +
      fila("Dress code", EVENTO.dress) +
      fila("Para la ocasión", "Tabla de quesos, champagne, vinos y minijuegos") +
      (d.mensaje ? fila("Tu mensaje", esc(d.mensaje).replace(/\n/g, "<br>")) : ""),
  )}
${boton(EVENTO.mapa, "Ver mapa")}
${boton(GCAL, "Agregar al calendario", false)}
${d.playlistUrl ? boton(d.playlistUrl, "Escuchar la playlist", false) : ""}
<p style="margin:12px 0 4px;text-align:center;font-family:${SANS};font-size:14px;line-height:22px;color:${C.muted};">¿Falta tu canción? <a href="${EVENTO.invitacion}#musica" target="_blank" style="color:${C.goldLight};">Agrégala desde la invitación</a>.</p>`);
}

export function declineHtml(d: Data): string {
  return shell(d, "Gracias por avisarnos.", `
${titulo(d, "gracias", "Te extrañaremos", 360, 92, 34)}
${parrafo(`Gracias por avisarnos, <b style="color:${C.goldLight};">${primero(d.nombre)}</b>. Lamentamos que no puedas acompañarnos esta vez. Si cambian tus planes, responde a este correo.`)}
${parrafo(`<span style="color:${C.goldLight};">¡Felices fiestas!</span>`)}`);
}

export function adminHtml(d: Data): string {
  return shell(d, `${d.nombre} ${d.asiste ? "confirmó" : "no asistirá"}`, `
${titulo(d, "aviso", "Nueva respuesta", 360, 92, 34)}
${parrafo(`<b style="color:${C.goldLight};">${esc(d.nombre)}</b> ${d.asiste ? "confirmó su asistencia." : "no podrá asistir."}`)}
${panel(
    fila("¿Viene?", d.asiste ? "<b>Sí</b>" : "<b>No</b>") +
      fila("Nombre", esc(d.nombre)) +
      fila("Correo", `<a href="mailto:${esc(d.correo)}" style="color:${C.goldLight};">${esc(d.correo)}</a>`) +
      fila("Acompañante", d.nombresInvitados.length ? d.nombresInvitados.map(esc).join("<br>") : "—") +
      fila("Total de personas", d.asiste ? String(1 + d.invitados) : "0") +
      fila("Mensaje o restricción", d.mensaje ? esc(d.mensaje).replace(/\n/g, "<br>") : "—") +
      (d.asiste ? fila("Pase", esc(d.pase)) : ""),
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
    d.asiste ? `Pase: ${d.pase}` : "",
  ].filter(Boolean).join("\n");
}

export function guestText(d: Data): string {
  if (!d.asiste) {
    return `Gracias, ${d.nombre}, por avisarnos que no podrás acompañarnos en la ${EVENTO.nombre}. Si cambian tus planes, responde a este correo.\n${EVENTO.invitacion}`;
  }
  return [
    `PASE DIGITAL — ${EVENTO.nombre}`,
    `Pase: ${d.pase}`,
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
