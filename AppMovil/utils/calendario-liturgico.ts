/**
 * Calendario litúrgico por fecha (Calendario Romano General), sin depender de la tabla
 * `lecturas`: dado un día devuelve el tiempo, la semana, el nombre de la celebración, el
 * color, el rango y los ciclos del leccionario. Es lo que permite que el Home, el
 * Evangelio y el Calendario sigan mostrando el día litúrgico cuando la fecha no tiene
 * lecturas cargadas. Puerto de `util/CalendarioLiturgico.kt`, `util/LiturgicalCalendar.kt`
 * y `util/Precepto.kt` de la app Android.
 *
 * Alcance: ciclo temporal completo, solemnidades y fiestas del calendario general con su
 * precedencia sobre domingos y ferias, y traslado de las solemnidades impedidas. Las
 * memorias de los santos no se nombran acá (las cubre el santoral de la base), salvo las
 * dos que dependen de la Pascua.
 *
 * Todo el cómputo corre en UTC para que la zona horaria del teléfono no mueva un día.
 */

// ─── Fechas ───────────────────────────────────────────────────────────────────

/** Fecha civil simple (sin hora ni zona): la forma en que la app maneja los días. */
export interface Fecha {
  y: number;
  /** 1..12 */
  m: number;
  d: number;
}

const MS_DIA = 86_400_000;

export function parsearFecha(iso: string): Fecha | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

export function aIso(f: Fecha): string {
  return `${f.y}-${String(f.m).padStart(2, "0")}-${String(f.d).padStart(2, "0")}`;
}

/** Millis UTC del mediodía de la fecha (el mediodía evita bordes de DST). */
function utc(f: Fecha): number {
  return Date.UTC(f.y, f.m - 1, f.d, 12);
}

function deUtc(millis: number): Fecha {
  const d = new Date(millis);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

export function sumarDias(f: Fecha, n: number): Fecha {
  return deUtc(utc(f) + n * MS_DIA);
}

function comparar(a: Fecha, b: Fecha): number {
  return utc(a) - utc(b);
}

function esMenorOIgual(a: Fecha, b: Fecha): boolean {
  return comparar(a, b) <= 0;
}

function esIgual(a: Fecha, b: Fecha): boolean {
  return comparar(a, b) === 0;
}

/** 0 = domingo, 1 = lunes … 6 = sábado. */
export function diaDeSemana(f: Fecha): number {
  return new Date(utc(f)).getUTCDay();
}

/** Comparación genérica entre dos fechas ISO (YYYY-MM-DD). */
export function compararIso(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function de(f: Fecha, y: number, m: number, d: number): Fecha {
  return { y, m, d };
}

// ─── Tipos litúrgicos ─────────────────────────────────────────────────────────

export type TiempoLiturgico =
  | "adviento"
  | "navidad"
  | "cuaresma"
  | "triduo"
  | "pascua"
  | "ordinario";

export const ETIQUETA_TIEMPO: Record<TiempoLiturgico, string> = {
  adviento: "Adviento",
  navidad: "Navidad",
  cuaresma: "Cuaresma",
  triduo: "Triduo Pascual",
  pascua: "Pascua",
  ordinario: "Tiempo Ordinario",
};

export type ColorLiturgico = "verde" | "morado" | "blanco" | "rojo" | "rosa";

/** Nombre legible y hex, en paridad con la app Android. */
export const COLOR_LITURGICO: Record<ColorLiturgico, { nombre: string; hex: string }> = {
  verde: { nombre: "Verde", hex: "#4CAF50" },
  morado: { nombre: "Morado", hex: "#7B3FAF" },
  blanco: { nombre: "Blanco", hex: "#E8C97A" },
  rojo: { nombre: "Rojo", hex: "#C0392B" },
  rosa: { nombre: "Rosa", hex: "#E08AAE" },
};

export type RangoLiturgico =
  | "solemnidad"
  | "fiesta"
  | "memoria"
  | "conmemoracion"
  | "domingo"
  | "feria";

export const ETIQUETA_RANGO: Record<RangoLiturgico, string> = {
  solemnidad: "Solemnidad",
  fiesta: "Fiesta",
  memoria: "Memoria",
  conmemoracion: "Conmemoración",
  domingo: "Domingo",
  feria: "Feria",
};

/** Ciclo del leccionario dominical. */
export type CicloDominical = "A" | "B" | "C";

/** Ciclo del leccionario ferial del Tiempo Ordinario (I = años impares, II = pares). */
export type CicloFerial = "I" | "II";

/**
 * Traslados que cada conferencia episcopal decide. El valor por defecto replica el
 * calendario que hoy publica la fuente de la tabla `lecturas` (Vatican News en español):
 * Epifanía el 6 de enero, Ascensión en jueves y Corpus Christi en domingo, para que el día
 * calculado coincida con las lecturas guardadas. La fuente no es estable: en enero de 2026
 * publicó la Epifanía en domingo y en 2027 volvió al 6 de enero.
 */
export interface ReglasRegionales {
  epifaniaEnDomingo: boolean;
  ascensionEnDomingo: boolean;
  corpusEnDomingo: boolean;
}

/** Calendario de la fuente de las lecturas del asset. */
export const REGLAS_FUENTE_LECTURAS: ReglasRegionales = {
  epifaniaEnDomingo: false,
  ascensionEnDomingo: false,
  corpusEnDomingo: true,
};

/**
 * Calendario litúrgico para la Argentina (CEA): Epifanía el 6 de enero y Ascensión y
 * Corpus Christi trasladados al domingo. Es el que sigue el leccionario.
 */
export const REGLAS_ARGENTINA: ReglasRegionales = {
  epifaniaEnDomingo: false,
  ascensionEnDomingo: true,
  corpusEnDomingo: true,
};

/** Calendario Romano General sin traslados. */
export const REGLAS_UNIVERSAL: ReglasRegionales = {
  epifaniaEnDomingo: false,
  ascensionEnDomingo: false,
  corpusEnDomingo: false,
};

export interface DiaLiturgico {
  fecha: Fecha;
  tiempo: TiempoLiturgico;
  /** Semana del tiempo litúrgico (1..34); 0 cuando el día no pertenece a una semana numerada. */
  semana: number;
  nombre: string;
  color: ColorLiturgico;
  rango: RangoLiturgico;
  cicloDominical: CicloDominical;
  cicloFerial: CicloFerial;
  /**
   * Fecha propia (mes-día) de la solemnidad o fiesta de fecha fija que se celebra ese día,
   * aunque se haya trasladado (la Anunciación en Semana Santa pasa al lunes tras la
   * octava, pero sigue siendo la del 25/3); null si manda el ciclo temporal.
   */
  fechaPropia: { m: number; d: number } | null;
}

export function esDomingo(f: Fecha): boolean {
  return diaDeSemana(f) === 0;
}

/** "Ciclo B · Año I", para mostrar junto al día. */
export function etiquetaCiclos(dia: DiaLiturgico): string {
  return `Ciclo ${dia.cicloDominical} · Año ${dia.cicloFerial}`;
}

// ─── Fechas ancla ─────────────────────────────────────────────────────────────

/**
 * Domingo de Pascua del año (computus gregoriano, algoritmo de Meeus/Jones/Butcher).
 * Las reglas de misterios del rosario y el calendario completo dependen de esta fecha.
 */
export function domingoDePascua(anio: number): Fecha {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  const mes = Math.floor(n / 31);
  const dia = (n % 31) + 1;
  return de({ y: 0, m: 0, d: 0 }, anio, mes, dia);
}

/** Miércoles de Ceniza: 46 días antes del Domingo de Pascua. */
export function miercolesDeCeniza(anio: number): Fecha {
  return sumarDias(domingoDePascua(anio), -46);
}

/**
 * Primer domingo de Adviento: el cuarto domingo antes de Navidad (cae siempre entre el
 * 27 de noviembre y el 3 de diciembre).
 */
export function primerDomingoDeAdviento(anio: number): Fecha {
  const navidad = de({ y: 0, m: 0, d: 0 }, anio, 12, 25);
  // Día de la semana en numeración ISO (lunes 1 … domingo 7), como en el port Android.
  const dia = diaDeSemana(navidad);
  const iso = dia === 0 ? 7 : dia;
  return sumarDias(navidad, -(21 + iso));
}

/** ¿La fecha cae en Adviento? (desde el primer domingo, Nochebuena incluida). */
export function esAdviento(f: Fecha): boolean {
  return (
    esMenorOIgual(primerDomingoDeAdviento(f.y), f) &&
    comparar(f, de({ y: 0, m: 0, d: 0 }, f.y, 12, 25)) < 0
  );
}

/** ¿La fecha cae en Cuaresma? (desde el Miércoles de Ceniza hasta el Sábado Santo). */
export function esCuaresma(f: Fecha): boolean {
  return (
    esMenorOIgual(miercolesDeCeniza(f.y), f) && comparar(f, domingoDePascua(f.y)) < 0
  );
}

/** Epifanía del año: 6 de enero, o el domingo entre el 2 y el 8 donde se traslada. */
export function epifania(anio: number, reglas: ReglasRegionales = REGLAS_FUENTE_LECTURAS): Fecha {
  if (!reglas.epifaniaEnDomingo) return de({ y: 0, m: 0, d: 0 }, anio, 1, 6);
  let dia = de({ y: 0, m: 0, d: 0 }, anio, 1, 2);
  while (diaDeSemana(dia) !== 0) dia = sumarDias(dia, 1);
  return dia;
}

/**
 * Bautismo del Señor: el domingo siguiente a la Epifanía. Donde la Epifanía se traslada
 * al domingo y cae el 7 u 8 de enero, pasa al lunes siguiente.
 */
export function bautismoDelSenor(anio: number, reglas: ReglasRegionales = REGLAS_FUENTE_LECTURAS): Fecha {
  const epi = epifania(anio, reglas);
  if (reglas.epifaniaEnDomingo && epi.d >= 7) return sumarDias(epi, 1);
  let dia = sumarDias(epi, 1);
  while (diaDeSemana(dia) !== 0) dia = sumarDias(dia, 1);
  return dia;
}

/** Domingo de Pentecostés: 49 días después de la Pascua. */
export function pentecostes(anio: number): Fecha {
  return sumarDias(domingoDePascua(anio), 49);
}

/** Ascensión del Señor: jueves de la VI semana de Pascua, o el VII domingo donde se traslada. */
export function ascension(anio: number, reglas: ReglasRegionales = REGLAS_FUENTE_LECTURAS): Fecha {
  return sumarDias(domingoDePascua(anio), reglas.ascensionEnDomingo ? 42 : 39);
}

/** Corpus Christi: jueves posterior a la Santísima Trinidad, o el domingo siguiente. */
export function corpusChristi(anio: number, reglas: ReglasRegionales = REGLAS_FUENTE_LECTURAS): Fecha {
  return sumarDias(pentecostes(anio), reglas.corpusEnDomingo ? 14 : 11);
}

/** Jesucristo, Rey del Universo: último domingo del Tiempo Ordinario. */
export function cristoRey(anio: number): Fecha {
  return sumarDias(primerDomingoDeAdviento(anio), -7);
}

/** Sagrada Familia: domingo dentro de la octava de Navidad, o el 30/12 si Navidad es domingo. */
export function sagradaFamilia(anio: number): Fecha {
  const navidad = de({ y: 0, m: 0, d: 0 }, anio, 12, 25);
  if (diaDeSemana(navidad) === 0) return de({ y: 0, m: 0, d: 0 }, anio, 12, 30);
  let dia = sumarDias(navidad, 1);
  while (diaDeSemana(dia) !== 0) dia = sumarDias(dia, 1);
  return dia;
}

/** Año litúrgico: el año civil en que termina (el Adviento ya cuenta para el siguiente). */
export function anioLiturgico(f: Fecha): number {
  return esMenorOIgual(primerDomingoDeAdviento(f.y), f) ? f.y + 1 : f.y;
}

/** Ciclo dominical del año litúrgico al que pertenece la fecha (cambia el I Domingo de Adviento). */
export function cicloDominical(f: Fecha): CicloDominical {
  const r = anioLiturgico(f) % 3;
  return r === 1 ? "A" : r === 2 ? "B" : "C";
}

/** Ciclo ferial: año I en los años litúrgicos impares, año II en los pares. */
export function cicloFerial(f: Fecha): CicloFerial {
  return anioLiturgico(f) % 2 === 1 ? "I" : "II";
}

// ─── Días de precepto (Argentina) ─────────────────────────────────────────────

/**
 * Días de precepto en la Argentina, según el Calendario litúrgico de la CEA («Días de
 * precepto»): todos los domingos, el 1 de enero (Santa María, Madre de Dios), el 15 de
 * agosto (Asunción), el 8 de diciembre (Inmaculada Concepción) y el 25 de diciembre
 * (Natividad del Señor). Epifanía, Ascensión y Corpus Christi se celebran en domingo.
 */
const FIESTAS_DE_PRECEPTO = new Set(["01-01", "08-15", "12-08", "12-25"]);

export function esDiaDePrecepto(f: Fecha): boolean {
  return diaDeSemana(f) === 0 || FIESTAS_DE_PRECEPTO.has(`${String(f.m).padStart(2, "0")}-${String(f.d).padStart(2, "0")}`);
}

// ─── Motor ────────────────────────────────────────────────────────────────────

/**
 * Precedencia según la tabla de los días litúrgicos (número menor = precede):
 * 1 Triduo · 2 Navidad, Epifanía, Ascensión, Pentecostés, domingos de Adviento, Cuaresma y
 * Pascua, Ceniza, Semana Santa y octava de Pascua · 3 solemnidades y Fieles Difuntos ·
 * 5 fiestas del Señor · 6 domingos de Navidad y del Tiempo Ordinario · 7 fiestas ·
 * 9 ferias del 17 al 24/12, octava de Navidad y ferias de Cuaresma · 10 memorias ·
 * 13 demás ferias.
 */
const Precedencia = {
  TRIDUO: 1,
  MAYOR: 2,
  SOLEMNIDAD: 3,
  FIESTA_DEL_SENOR: 5,
  DOMINGO: 6,
  FIESTA: 7,
  FERIA_PRIVILEGIADA: 9,
  MEMORIA: 10,
  FERIA: 13,
} as const;

interface Celebracion {
  nombre: string;
  rango: RangoLiturgico;
  color: ColorLiturgico;
  precedencia: number;
  tiempo: TiempoLiturgico;
  semana: number;
}

interface Fija {
  m: number;
  d: number;
  nombre: string;
  rango: RangoLiturgico;
  color: ColorLiturgico;
  precedencia: number;
}

function celebracion(
  nombre: string,
  rango: RangoLiturgico,
  color: ColorLiturgico,
  precedencia: number,
  tiempo: TiempoLiturgico = "ordinario",
  semana = 0,
): Celebracion {
  return { nombre, rango, color, precedencia, tiempo, semana };
}

function solemnidad(m: number, d: number, nombre: string, color: ColorLiturgico = "blanco"): Fija {
  return { m, d, nombre, rango: "solemnidad", color, precedencia: Precedencia.SOLEMNIDAD };
}

function fiestaDelSenor(m: number, d: number, nombre: string, color: ColorLiturgico = "blanco"): Fija {
  return { m, d, nombre, rango: "fiesta", color, precedencia: Precedencia.FIESTA_DEL_SENOR };
}

function fiesta(m: number, d: number, nombre: string, color: ColorLiturgico = "blanco"): Fija {
  return { m, d, nombre, rango: "fiesta", color, precedencia: Precedencia.FIESTA };
}

/** Solemnidades de fecha fija que se trasladan si quedan impedidas. */
const SOLEMNIDADES_FIJAS: Fija[] = [
  solemnidad(3, 19, "San José, esposo de la Virgen María"),
  solemnidad(3, 25, "Anunciación del Señor"),
  solemnidad(6, 24, "Natividad de san Juan Bautista"),
  solemnidad(6, 29, "Santos Pedro y Pablo, apóstoles", "rojo"),
  solemnidad(8, 15, "Asunción de la Virgen María"),
  solemnidad(11, 1, "Todos los Santos"),
  solemnidad(12, 8, "Inmaculada Concepción de la Virgen María"),
];

/** Fiestas y la conmemoración de los difuntos: si quedan impedidas, ese año se omiten. */
const FIESTAS_FIJAS: Fija[] = [
  fiesta(1, 25, "Conversión de san Pablo, apóstol"),
  fiestaDelSenor(2, 2, "Presentación del Señor"),
  fiesta(2, 22, "Cátedra de san Pedro, apóstol"),
  fiesta(4, 25, "San Marcos, evangelista", "rojo"),
  fiesta(5, 3, "Santos Felipe y Santiago, apóstoles", "rojo"),
  fiesta(5, 14, "San Matías, apóstol", "rojo"),
  fiesta(5, 31, "Visitación de la Virgen María"),
  fiesta(7, 3, "Santo Tomás, apóstol", "rojo"),
  fiesta(7, 22, "Santa María Magdalena"),
  fiesta(7, 25, "Santiago, apóstol", "rojo"),
  fiestaDelSenor(8, 6, "Transfiguración del Señor"),
  fiesta(8, 10, "San Lorenzo, diácono y mártir", "rojo"),
  fiesta(8, 24, "San Bartolomé, apóstol", "rojo"),
  fiesta(9, 8, "Natividad de la Virgen María"),
  fiestaDelSenor(9, 14, "Exaltación de la Santa Cruz", "rojo"),
  fiesta(9, 21, "San Mateo, apóstol y evangelista", "rojo"),
  fiesta(9, 29, "Santos arcángeles Miguel, Gabriel y Rafael"),
  fiesta(10, 18, "San Lucas, evangelista", "rojo"),
  fiesta(10, 28, "Santos Simón y Judas, apóstoles", "rojo"),
  {
    m: 11,
    d: 2,
    nombre: "Conmemoración de todos los fieles difuntos",
    rango: "conmemoracion",
    color: "morado",
    precedencia: Precedencia.SOLEMNIDAD,
  },
  fiestaDelSenor(11, 9, "Dedicación de la Basílica de Letrán"),
  fiesta(11, 30, "San Andrés, apóstol", "rojo"),
  fiesta(12, 26, "San Esteban, protomártir", "rojo"),
  fiesta(12, 27, "San Juan, apóstol y evangelista"),
  fiesta(12, 28, "Santos Inocentes, mártires", "rojo"),
];

/**
 * Si el 25/3, el 6/8… tienen una solemnidad o fiesta del Calendario Romano General: esas
 * las resuelve [diaLiturgico] (con sus traslados). Las demás que el leccionario trae como
 * solemnidad o fiesta son propias de la Argentina (Luján, Santa Rosa de Lima).
 */
export function esCelebracionFijaGeneral(mes: number, dia: number): boolean {
  return (
    SOLEMNIDADES_FIJAS.some((s) => s.m === mes && s.d === dia) ||
    FIESTAS_FIJAS.some((s) => s.m === mes && s.d === dia)
  );
}

/** Día litúrgico de una fecha según el Calendario Romano General y las reglas regionales. */
export function diaLiturgico(fecha: Fecha, reglas: ReglasRegionales = REGLAS_FUENTE_LECTURAS): DiaLiturgico {
  const temporal = diaTemporal(fecha, reglas);
  const fija = celebracionFijaEn(fecha, reglas);
  const gana = fija !== null && fija.precedencia < temporal.precedencia;
  return {
    fecha,
    tiempo: temporal.tiempo,
    semana: temporal.semana,
    nombre: gana ? fija!.nombre : temporal.nombre,
    color: gana ? fija!.color : temporal.color,
    rango: gana ? fija!.rango : temporal.rango,
    cicloDominical: cicloDominical(fecha),
    cicloFerial: cicloFerial(fecha),
    fechaPropia: gana ? { m: fija!.m, d: fija!.d } : null,
  };
}

/**
 * Fecha efectiva de cada solemnidad fija del año. Una solemnidad impedida por un día de
 * precedencia igual o mayor se traslada:
 * - San José en Semana Santa se anticipa al sábado anterior al Domingo de Ramos.
 * - La Anunciación en Semana Santa o en la octava de Pascua pasa al lunes posterior al
 *   II Domingo de Pascua.
 * - El resto, al primer día libre siguiente (p. ej. la Inmaculada en domingo de Adviento
 *   pasa al lunes 9; algunos países la mantienen en domingo por indulto).
 */
function solemnidadesDelAnio(anio: number, reglas: ReglasRegionales): Map<string, Fija> {
  const pascua = domingoDePascua(anio);
  const ramos = sumarDias(pascua, -7);
  const finOctava = sumarDias(pascua, 7);
  const resultado = new Map<string, Fija>();

  for (const solemnidadFija of SOLEMNIDADES_FIJAS) {
    const natural = de({ y: 0, m: 0, d: 0 }, anio, solemnidadFija.m, solemnidadFija.d);
    const impedida = diaTemporal(natural, reglas).precedencia <= Precedencia.SOLEMNIDAD;
    let efectiva: Fecha;
    if (!impedida) {
      efectiva = natural;
    } else if (
      esMenorOIgual(ramos, natural) &&
      esMenorOIgual(natural, finOctava) &&
      solemnidadFija.m === 3 &&
      solemnidadFija.d === 19
    ) {
      efectiva = sumarDias(ramos, -1);
    } else if (esMenorOIgual(ramos, natural) && esMenorOIgual(natural, finOctava)) {
      efectiva = sumarDias(finOctava, 1);
    } else {
      efectiva = sumarDias(natural, 1);
      while (
        diaTemporal(efectiva, reglas).precedencia <= Precedencia.SOLEMNIDAD ||
        resultado.has(aIso(efectiva))
      ) {
        efectiva = sumarDias(efectiva, 1);
      }
    }
    resultado.set(aIso(efectiva), solemnidadFija);
  }
  return resultado;
}

/** Celebración de fecha fija que corresponde a la fecha, con los traslados ya aplicados. */
function celebracionFijaEn(fecha: Fecha, reglas: ReglasRegionales): Fija | null {
  const trasladadas = solemnidadesDelAnio(fecha.y, reglas);
  const trasladada = trasladadas.get(aIso(fecha));
  if (trasladada) return trasladada;
  return FIESTAS_FIJAS.find((s) => s.m === fecha.m && s.d === fecha.d) ?? null;
}

/** Celebración del ciclo temporal (tiempos, domingos, ferias y solemnidades móviles). */
function diaTemporal(fecha: Fecha, reglas: ReglasRegionales): Celebracion {
  const anio = fecha.y;
  const pascua = domingoDePascua(anio);
  const ceniza = sumarDias(pascua, -46);
  const pente = sumarDias(pascua, 49);
  const inicioAdviento = primerDomingoDeAdviento(anio);
  const natividad = de({ y: 0, m: 0, d: 0 }, anio, 12, 25);
  const bautismo = bautismoDelSenor(anio, reglas);

  if (esMenorOIgual(fecha, bautismo)) return navidadDeEnero(fecha, bautismo, reglas);
  if (comparar(fecha, ceniza) < 0) return ordinario(fecha, 1 + semanasEntre(bautismo, fecha));
  if (comparar(fecha, pascua) < 0) return cuaresma(fecha, ceniza, pascua);
  if (esMenorOIgual(fecha, pente)) return pascual(fecha, pascua, pente, reglas);
  if (comparar(fecha, inicioAdviento) < 0) return despuesDePentecostes(fecha, pente, inicioAdviento, reglas);
  if (comparar(fecha, natividad) < 0) return adviento(fecha, inicioAdviento);
  return navidadDeDiciembre(fecha, natividad);
}

function navidadDeEnero(fecha: Fecha, bautismo: Fecha, reglas: ReglasRegionales): Celebracion {
  const epi = epifania(fecha.y, reglas);
  const tiempo: TiempoLiturgico = "navidad";
  if (fecha.d === 1) {
    return celebracion("Santa María, Madre de Dios", "solemnidad", "blanco", Precedencia.SOLEMNIDAD, tiempo);
  }
  if (esIgual(fecha, epi)) {
    return celebracion("Epifanía del Señor", "solemnidad", "blanco", Precedencia.MAYOR, tiempo);
  }
  if (esIgual(fecha, bautismo)) {
    return celebracion("Bautismo del Señor", "fiesta", "blanco", Precedencia.FIESTA_DEL_SENOR, tiempo);
  }
  if (diaDeSemana(fecha) === 0) {
    return celebracion("II Domingo después de Navidad", "domingo", "blanco", Precedencia.DOMINGO, tiempo);
  }
  if (comparar(fecha, epi) > 0) {
    return celebracion(`${nombreDia(fecha)} después de Epifanía`, "feria", "blanco", Precedencia.FERIA, tiempo);
  }
  return celebracion(
    `Feria del Tiempo de Navidad (${fecha.d} de enero)`,
    "feria",
    "blanco",
    Precedencia.FERIA,
    tiempo,
  );
}

function navidadDeDiciembre(fecha: Fecha, navidad: Fecha): Celebracion {
  const tiempo: TiempoLiturgico = "navidad";
  if (esIgual(fecha, navidad)) {
    return celebracion("Natividad del Señor", "solemnidad", "blanco", Precedencia.MAYOR, tiempo);
  }
  if (esIgual(fecha, sagradaFamilia(fecha.y))) {
    return celebracion(
      "Sagrada Familia de Jesús, María y José",
      "fiesta",
      "blanco",
      Precedencia.FIESTA_DEL_SENOR,
      tiempo,
    );
  }
  return celebracion(
    `Día ${fecha.d - 24} dentro de la Octava de Navidad`,
    "feria",
    "blanco",
    Precedencia.FERIA_PRIVILEGIADA,
    tiempo,
  );
}

function adviento(fecha: Fecha, inicio: Fecha): Celebracion {
  const tiempo: TiempoLiturgico = "adviento";
  const semana = 1 + semanasEntre(inicio, fecha);
  if (diaDeSemana(fecha) === 0) {
    return celebracion(
      `${romano(semana)} Domingo de Adviento`,
      "domingo",
      semana === 3 ? "rosa" : "morado",
      Precedencia.MAYOR,
      tiempo,
      semana,
    );
  }
  if (fecha.d >= 17) {
    return celebracion(
      `Feria mayor de Adviento (${fecha.d} de diciembre)`,
      "feria",
      "morado",
      Precedencia.FERIA_PRIVILEGIADA,
      tiempo,
      semana,
    );
  }
  return celebracion(
    `${nombreDia(fecha)} de la ${romano(semana)} semana de Adviento`,
    "feria",
    "morado",
    Precedencia.FERIA,
    tiempo,
    semana,
  );
}

function cuaresma(fecha: Fecha, ceniza: Fecha, pascua: Fecha): Celebracion {
  const tiempo: TiempoLiturgico = "cuaresma";
  const primerDomingo = sumarDias(ceniza, 4);
  const ramos = sumarDias(pascua, -7);
  const semana = comparar(fecha, primerDomingo) < 0 ? 0 : 1 + semanasEntre(primerDomingo, fecha);
  const diasAPascua = Math.round((utc(pascua) - utc(fecha)) / MS_DIA);

  if (esIgual(fecha, ceniza)) {
    return celebracion("Miércoles de Ceniza", "feria", "morado", Precedencia.MAYOR, tiempo);
  }
  if (comparar(fecha, primerDomingo) < 0) {
    return celebracion(`${nombreDia(fecha)} después de Ceniza`, "feria", "morado", Precedencia.FERIA_PRIVILEGIADA, tiempo);
  }
  if (esIgual(fecha, ramos)) {
    return celebracion("Domingo de Ramos en la Pasión del Señor", "domingo", "rojo", Precedencia.MAYOR, tiempo, semana);
  }
  if (diasAPascua === 3) {
    return celebracion("Jueves Santo", "feria", "blanco", Precedencia.TRIDUO, "triduo");
  }
  if (diasAPascua === 2) {
    return celebracion("Viernes Santo de la Pasión del Señor", "feria", "rojo", Precedencia.TRIDUO, "triduo");
  }
  if (diasAPascua === 1) {
    return celebracion("Sábado Santo", "feria", "morado", Precedencia.TRIDUO, "triduo");
  }
  if (comparar(fecha, ramos) > 0) {
    return celebracion(`${nombreDia(fecha)} Santo`, "feria", "morado", Precedencia.MAYOR, tiempo, semana);
  }
  if (diaDeSemana(fecha) === 0) {
    return celebracion(
      `${romano(semana)} Domingo de Cuaresma`,
      "domingo",
      semana === 4 ? "rosa" : "morado",
      Precedencia.MAYOR,
      tiempo,
      semana,
    );
  }
  return celebracion(
    `${nombreDia(fecha)} de la ${romano(semana)} semana de Cuaresma`,
    "feria",
    "morado",
    Precedencia.FERIA_PRIVILEGIADA,
    tiempo,
    semana,
  );
}

function pascual(fecha: Fecha, pascua: Fecha, pente: Fecha, reglas: ReglasRegionales): Celebracion {
  const tiempo: TiempoLiturgico = "pascua";
  const semana = 1 + semanasEntre(pascua, fecha);
  if (esIgual(fecha, pascua)) {
    return celebracion(
      "Domingo de Pascua de la Resurrección del Señor",
      "solemnidad",
      "blanco",
      Precedencia.TRIDUO,
      tiempo,
      1,
    );
  }
  if (esIgual(fecha, pente)) {
    return celebracion("Domingo de Pentecostés", "solemnidad", "rojo", Precedencia.MAYOR, tiempo);
  }
  if (esIgual(fecha, ascension(fecha.y, reglas))) {
    return celebracion("Ascensión del Señor", "solemnidad", "blanco", Precedencia.MAYOR, tiempo, semana);
  }
  if (semana === 1) {
    return celebracion(`${nombreDia(fecha)} de la Octava de Pascua`, "solemnidad", "blanco", Precedencia.MAYOR, tiempo, 1);
  }
  if (diaDeSemana(fecha) === 0) {
    return celebracion(
      semana === 2
        ? "II Domingo de Pascua o de la Divina Misericordia"
        : `${romano(semana)} Domingo de Pascua`,
      "domingo",
      "blanco",
      Precedencia.MAYOR,
      tiempo,
      semana,
    );
  }
  return celebracion(
    `${nombreDia(fecha)} de la ${romano(semana)} semana de Pascua`,
    "feria",
    "blanco",
    Precedencia.FERIA,
    tiempo,
    semana,
  );
}

function despuesDePentecostes(fecha: Fecha, pente: Fecha, advientoInicio: Fecha, reglas: ReglasRegionales): Celebracion {
  const rey = sumarDias(advientoInicio, -7);
  const semana = 34 - semanasEntre(fecha, rey);
  const tiempo: TiempoLiturgico = "ordinario";

  if (esIgual(fecha, sumarDias(pente, 1))) {
    return celebracion(
      "Bienaventurada Virgen María, Madre de la Iglesia",
      "memoria",
      "blanco",
      Precedencia.MEMORIA,
      tiempo,
      semana,
    );
  }
  if (esIgual(fecha, sumarDias(pente, 7))) {
    return celebracion("Santísima Trinidad", "solemnidad", "blanco", Precedencia.SOLEMNIDAD, tiempo, semana);
  }
  if (esIgual(fecha, corpusChristi(fecha.y, reglas))) {
    return celebracion("Santísimo Cuerpo y Sangre de Cristo", "solemnidad", "blanco", Precedencia.SOLEMNIDAD, tiempo, semana);
  }
  if (esIgual(fecha, sumarDias(pente, 19))) {
    return celebracion("Sagrado Corazón de Jesús", "solemnidad", "blanco", Precedencia.SOLEMNIDAD, tiempo, semana);
  }
  if (esIgual(fecha, sumarDias(pente, 20))) {
    return celebracion(
      "Inmaculado Corazón de la Virgen María",
      "memoria",
      "blanco",
      Precedencia.MEMORIA,
      tiempo,
      semana,
    );
  }
  if (esIgual(fecha, rey)) {
    return celebracion("Jesucristo, Rey del Universo", "solemnidad", "blanco", Precedencia.SOLEMNIDAD, tiempo, semana);
  }
  return ordinario(fecha, semana);
}

function ordinario(fecha: Fecha, semana: number): Celebracion {
  if (diaDeSemana(fecha) === 0) {
    return celebracion(
      `${romano(semana)} Domingo del Tiempo Ordinario`,
      "domingo",
      "verde",
      Precedencia.DOMINGO,
      "ordinario",
      semana,
    );
  }
  return celebracion(
    `${nombreDia(fecha)} de la ${romano(semana)} semana del Tiempo Ordinario`,
    "feria",
    "verde",
    Precedencia.FERIA,
    "ordinario",
    semana,
  );
}

// ─── Utilidades ───────────────────────────────────────────────────────────────

/** Domingo que abre la semana litúrgica de la fecha (el mismo día si ya es domingo). */
function domingoDeLaSemana(f: Fecha): Fecha {
  return sumarDias(f, -(diaDeSemana(f) % 7));
}

/** Semanas litúrgicas completas entre la semana de `desde` y la de `hasta`. */
function semanasEntre(desde: Fecha, hasta: Fecha): number {
  const dias = Math.round((utc(domingoDeLaSemana(hasta)) - utc(domingoDeLaSemana(desde))) / MS_DIA);
  return Math.floor(dias / 7);
}

const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function nombreDia(f: Fecha): string {
  return DIAS_SEMANA[diaDeSemana(f)];
}

const ROMANOS = [
  "", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
  "XXI", "XXII", "XXIII", "XXIV", "XXV", "XXVI", "XXVII", "XXVIII", "XXIX", "XXX",
  "XXXI", "XXXII", "XXXIII", "XXXIV",
];

function romano(n: number): string {
  return ROMANOS[n] ?? String(n);
}

// ─── Atajos para ISO ──────────────────────────────────────────────────────────

/** Día litúrgico de una fecha ISO (YYYY-MM-DD); null si la fecha no se puede leer. */
export function diaLiturgicoDe(iso: string, reglas: ReglasRegionales = REGLAS_FUENTE_LECTURAS): DiaLiturgico | null {
  const f = parsearFecha(iso);
  return f ? diaLiturgico(f, reglas) : null;
}
