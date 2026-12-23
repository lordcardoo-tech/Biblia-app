/**
 * Claves del leccionario (las del Leccionario de curas.com.ar, que comparte el Misal) para
 * una fecha, de la más propia a la más general:
 *
 * - celebraciones con lecturas propias: `ramos`, `jueves-santo`, `pascua-dia`, `trinidad`,
 *   `md:12-08` (solemnidades y fiestas de fecha fija, aun trasladadas)…
 * - el día del ciclo temporal: `adv:dom:1`, `adv:fer:2:3` (semana 2, miércoles),
 *   `adv:12-17`, `nav:01-03`, `cuar:fer:1:5`, `pas:oct:2`, `dda:dom:14`, `dda:fer:14:2`…
 *
 * Las ferias usan 1 = lunes … 6 = sábado. El ciclo A/B/C y el año I/II no van en la clave:
 * se eligen después entre las celebraciones que la comparten.
 *
 * Las memorias de los santos no tienen clave propia: en las memorias se leen las lecturas
 * de la feria salvo las que el leccionario marca con lecturas propias (María, Madre de la
 * Iglesia y el Corazón Inmaculado de María, que dependen de Pentecostés).
 *
 * Puerto de `util/ClaveLeccionario.kt` y de `claveDelMisal` (`LiturgiaRepository.kt`).
 */

import {
  type Fecha,
  type DiaLiturgico,
  type ReglasRegionales,
  REGLAS_ARGENTINA,
  REGLAS_FUENTE_LECTURAS,
  bautismoDelSenor,
  corpusChristi,
  cristoRey,
  diaLiturgico,
  domingoDePascua,
  epifania,
  miercolesDeCeniza,
  pentecostes,
  sagradaFamilia,
  ascension,
  aIso,
  sumarDias,
  esDomingo,
} from "./calendario-liturgico";

/** 0 = domingo, 1 = lunes … 6 = sábado (la fecha ya responde así). */
function diaDeSemana0(f: Fecha): number {
  return new Date(Date.UTC(f.y, f.m - 1, f.d, 12)).getUTCDay();
}

function dos(n: number): string {
  return String(n).padStart(2, "0");
}

/** Celebraciones móviles con lecturas propias (las que dependen de Pascua o de Navidad). */
function clavePropia(fecha: Fecha, reglas: ReglasRegionales): string | null {
  const anio = fecha.y;
  const pascua = domingoDePascua(anio);
  const ceniza = sumarDias(pascua, -46);
  const pente = pentecostes(anio);
  const aPascua = Math.round(
    (Date.UTC(pascua.y, pascua.m - 1, pascua.d, 12) - Date.UTC(fecha.y, fecha.m - 1, fecha.d, 12)) / 86_400_000,
  );
  if (fecha.m === 1 && fecha.d === 1) return "md:01-01";
  if (fecha.m === 12 && fecha.d === 25) return "md:12-25";
  if (aIso(fecha) === aIso(epifania(anio, reglas))) return "md:01-06";
  if (aIso(fecha) === aIso(ceniza)) return "cen:3";
  if (comparar(fecha, ceniza) > 0 && comparar(fecha, sumarDias(ceniza, 4)) < 0) return `cen:${diaDeSemana0(fecha)}`;
  if (aPascua === -7) return "ramos";
  if (aPascua >= -6 && aPascua <= -4) return `ss:${aPascua + 7}`;
  if (aPascua === -3) return "jueves-santo";
  if (aPascua === -2) return "viernes-santo";
  if (aPascua === -1) return "vigilia-pascual";
  if (aPascua === 0) return "pascua-dia";
  if (aPascua >= 1 && aPascua <= 6) return `pas:oct:${aPascua}`;
  if (aIso(fecha) === aIso(ascension(anio, reglas))) return "ascension";
  if (aIso(fecha) === aIso(pente)) return "pentecostes";
  if (aIso(fecha) === aIso(sumarDias(pente, 1))) return "madre-iglesia";
  if (aIso(fecha) === aIso(sumarDias(pente, 7))) return "trinidad";
  if (aIso(fecha) === aIso(corpusChristi(anio, reglas))) return "corpus";
  if (aIso(fecha) === aIso(sumarDias(pente, 19))) return "sagrado-corazon";
  if (aIso(fecha) === aIso(sumarDias(pente, 20))) return "corazon-inmaculado";
  if (aIso(fecha) === aIso(cristoRey(anio))) return "cristo-rey";
  if (aIso(fecha) === aIso(sagradaFamilia(anio))) return "sagrada-familia";
  if (aIso(fecha) === aIso(bautismoDelSenor(anio, reglas))) return "bautismo";
  return null;
}

function comparar(a: Fecha, b: Fecha): number {
  return Date.UTC(a.y, a.m - 1, a.d, 12) - Date.UTC(b.y, b.m - 1, b.d, 12);
}

function claveTemporal(fecha: Fecha, dia: DiaLiturgico): string {
  const d = diaDeSemana0(fecha);
  const semana = dia.semana;
  switch (dia.tiempo) {
    case "adviento":
      if (esDomingo(dia.fecha)) return `adv:dom:${semana}`;
      if (fecha.m === 12 && fecha.d >= 17) return `adv:12-${fecha.d}`;
      return `adv:fer:${semana}:${d}`;
    case "navidad":
      if (fecha.m === 12) return `nav:12-${dos(fecha.d)}`;
      if (esDomingo(dia.fecha)) return "nav:dom2";
      return `nav:01-${dos(fecha.d)}`;
    case "cuaresma":
    case "triduo":
      return esDomingo(dia.fecha) ? `cuar:dom:${semana}` : `cuar:fer:${semana}:${d}`;
    case "pascua":
      return esDomingo(dia.fecha) ? `pas:dom:${semana}` : `pas:fer:${semana}:${d}`;
    case "ordinario":
      return esDomingo(dia.fecha) ? `dda:dom:${semana}` : `dda:fer:${semana}:${d}`;
  }
}

/** Claves del leccionario para una fecha, de la más propia a la más general. */
export function clavesLeccionario(
  fecha: Fecha,
  reglas: ReglasRegionales = REGLAS_ARGENTINA,
): string[] {
  const dia = diaLiturgico(fecha, reglas);
  const propias: string[] = [];
  const propia = clavePropia(fecha, reglas);
  if (propia) propias.push(propia);
  if (dia.fechaPropia) propias.push(`md:${dos(dia.fechaPropia.m)}-${dos(dia.fechaPropia.d)}`);
  return [...propias, claveTemporal(fecha, dia)].filter((v, i, a) => a.indexOf(v) === i);
}

/**
 * Si una celebración propia de la Argentina que el leccionario trae como solemnidad o
 * fiesta en su fecha (Luján el 8/5, Santa Rosa de Lima el 30/8) se celebra en la fecha, o
 * si la impide un día de mayor precedencia: las solemnidades ceden ante los domingos de
 * Adviento, Cuaresma y Pascua, el Miércoles de Ceniza, la Semana Santa y la octava de
 * Pascua; las fiestas, además, ante cualquier domingo y cualquier solemnidad.
 */
export function celebracionLocalPrecede(
  fecha: Fecha,
  esSolemnidad: boolean,
  reglas: ReglasRegionales = REGLAS_ARGENTINA,
): boolean {
  const dia = diaLiturgico(fecha, reglas);
  const pascua = domingoDePascua(fecha.y);
  const aPascua = Math.round(
    (Date.UTC(fecha.y, fecha.m - 1, fecha.d, 12) - Date.UTC(pascua.y, pascua.m - 1, pascua.d, 12)) / 86_400_000,
  );
  const privilegiado =
    (aPascua >= -7 && aPascua <= 7) ||
    aIso(fecha) === aIso(miercolesDeCeniza(fecha.y)) ||
    (esDomingo(dia.fecha) && ["adviento", "cuaresma", "pascua"].includes(dia.tiempo)) ||
    dia.rango === "solemnidad" ||
    dia.fechaPropia !== null ||
    clavePropia(fecha, reglas) !== null;
  if (privilegiado) return false;
  return esSolemnidad || (!esDomingo(dia.fecha) && dia.rango !== "fiesta");
}

/**
 * Clave del leccionario → clave del Misal: las ferias del Tiempo durante el año rezan el
 * formulario de su semana y las del Tiempo de Navidad, el del día de la semana.
 */
export function claveDelMisal(clave: string, fecha: Fecha): string {
  const partes = clave.split(":");
  if (clave.startsWith("dda:fer:")) return `dda:dom:${partes[2]}`;
  if (clave.startsWith("nav:01-")) {
    // Kotlin usa dayOfWeek.value (lunes = 1 … domingo = 7), pero `nav:01-…` nunca cae en
    // domingo (esa fecha es `nav:dom2`), así que acá el índice 1..6 es idéntico.
    return `nav:sem:${diaDeSemana0(fecha)}`;
  }
  return clave;
}

/** Constante exportada para tests: las reglas de la fuente de lecturas. */
export const REGLAS_LECCIONARIO_DEFECTO = REGLAS_FUENTE_LECTURAS;
