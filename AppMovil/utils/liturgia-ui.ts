/**
 * Textos y utilidades de UI compartidos por las pantallas litúrgicas (Home, Evangelio y
 * Calendario). Puerto de los avisos de `ui/liturgia/HeroSection.kt`, de `lecturaDifiereDe`
 * (`LiturgiaViewModel.kt`) y de `compactarVersos`/`separarCita`/`empiezaConCita`
 * (`EvangelioScreen.kt`) de la app Android.
 */

import type { DiaCea, ColorCea } from "@/db/calendario-aea";
import type { Lectura } from "@/types";
import { COLOR_LITURGICO, type ColorLiturgico } from "@/utils/calendario-liturgico";

/** Aviso común del Home, el Evangelio y el Calendario cuando la fecha no tiene lecturas. */
export const SIN_LECTURAS_MENSAJE =
  "Las lecturas de este día todavía no están incluidas en esta versión de la app. " +
  "Se agregan con cada actualización.";

/** Aviso cuando hay citas del calendario de la CEA pero el texto de las lecturas falta. */
export const SIN_TEXTO_CON_CITAS_MENSAJE =
  "El texto de las lecturas de este día todavía no está incluido en la app. " +
  "Podés leerlas en la Biblia con estas citas.";

/** Aviso cuando las lecturas guardadas no son las del calendario de la Argentina. */
export const LECTURA_DIFIERE_MENSAJE =
  "Las lecturas de abajo no coinciden con el calendario litúrgico de la Argentina para " +
  "este día. Las oficiales son estas:";

/** Nota cuando alguna lectura se armó con el texto bíblico de la cita oficial. */
export const TEXTO_ARMADO_MENSAJE =
  "Algunas lecturas se muestran con el texto de El Libro del Pueblo de Dios según las " +
  "citas del calendario litúrgico de la Argentina. El leccionario puede variar en la " +
  "introducción y en los medios versículos.";

/** Fuente que se cita junto a los datos del calendario oficial. */
export const FUENTE_CEA = "Calendario litúrgico para la Argentina (CEA)";

const EVANGELISTAS = ["mateo", "marcos", "lucas", "juan"];

/**
 * Compara solo el evangelista: la referencia guardada dice «según san Juan» sin capítulo,
 * y el calendario «Juan 1, 1-18». Sin referencia o sin cita oficial no se puede afirmar
 * nada. Sirve para avisar cuando la fuente de `lecturas` celebró otro día (Epifanía,
 * Ascensión) y mostrar aparte las citas oficiales.
 */
export function lecturaDifiereDe(lectura: Lectura | null, cea: DiaCea | null): boolean {
  const referencia = lectura?.evangelio_ref?.toLowerCase();
  if (!referencia) return false;
  const oficial = cea?.lecturas?.evangelio.split(" ")[0]?.toLowerCase();
  if (!oficial || !EVANGELISTAS.includes(oficial)) return false;
  const guardado = EVANGELISTAS.find((e) => referencia.includes(`san ${e}`));
  if (!guardado) return false;
  return guardado !== oficial;
}

/**
 * Los salmos del leccionario vienen con una línea en blanco entre cada verso y varias
 * entre estrofas. Deja un salto simple entre versos y una sola línea en blanco entre
 * estrofas. Un texto en prosa (párrafos seguidos por saltos simples) no se toca.
 */
export function compactarVersos(texto: string): string {
  const lineas = texto.trim().split(/\r?\n/).map((l) => l.trim());
  const conTexto = lineas.filter((l) => l.length > 0).length;
  let pegadas = 0;
  for (let i = 1; i < lineas.length; i++) {
    if (lineas[i - 1].length > 0 && lineas[i].length > 0) pegadas++;
  }
  if (conTexto < 4 || pegadas > 0) return texto.trim();
  let salida = "";
  let blancos = 0;
  for (const linea of lineas) {
    if (linea.length === 0) {
      blancos++;
      continue;
    }
    if (salida.length > 0) salida += blancos >= 2 ? "\n\n" : "\n";
    salida += linea;
    blancos = 0;
  }
  return salida;
}

/** `true` si la primera línea del texto es una cita bíblica («Jn 9, 1. 6-9»). */
export function empiezaConCita(texto: string): boolean {
  const primera = (texto.trimStart().split(/\r?\n/)[0] ?? "").trim();
  // «Lucas 17, 20-25», «Jn 9, 1. 6-9», o sin coma en los libros de un capítulo: «Filemón 7-20».
  return (
    primera.length <= 80 &&
    /\d/.test(primera) &&
    (primera.includes(",") || /\d+\s*[-–]\s*\d+/.test(primera))
  );
}

/**
 * Separa la cita con la que empieza el texto guardado del Evangelio («Lucas 17, 20-25»)
 * del texto en sí, para mostrar la cita en su línea y el texto entre comillas.
 */
export function separarCita(texto: string): { cita: string | null; cuerpo: string } {
  const limpio = texto.trim();
  if (!empiezaConCita(limpio)) return { cita: null, cuerpo: limpio };
  const lineas = limpio.split(/\r?\n/);
  const cita = (lineas[0] ?? "").trim();
  return { cita: cita.length > 0 ? cita : null, cuerpo: lineas.slice(1).join("\n").trim() };
}

/**
 * Hex para pintar un color litúrgico, sea del calendario de la CEA («rosa» y sus variantes
 * ya resueltas) o del cálculo por fecha. Los cinco nombres comparten la tabla.
 */
export function hexDeColor(color: ColorLiturgico | ColorCea): string {
  return COLOR_LITURGICO[color].hex;
}
