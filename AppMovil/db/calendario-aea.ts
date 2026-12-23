/**
 * Calendario litúrgico para la Argentina (Comisión Episcopal de Liturgia de la CEA), tal
 * como lo publica el PDF anual. Los JSON se generan con el parser de la app Android
 * (`tools/calendario/parsear_calendario_cea.py`) y viajan en
 * `assets/calendario/cea-AAAA.json`. Puerto de `CalendarioCeaRepository.kt`.
 */

import { parsearFecha, type Fecha, aIso } from "@/utils/calendario-liturgico";

/** Citas de la Misa del día cuando el calendario las trae en la forma común. */
export interface LecturasCea {
  primera: string;
  salmo: string;
  segunda: string | null;
  evangelio: string;
}

export interface DiaCea {
  fecha: Fecha;
  /** «Feria», «Memoria obligatoria», «Solemnidad»…; null en los domingos. */
  rango: string | null;
  /** «Blanco», «Verde», «Morado», «Rojo», «Morado o rosado», «Morado o negro». */
  color: string;
  /** Título en mayúsculas («EPIFANÍA DEL SEÑOR», «3º DURANTE EL AÑO»); null en ferias. */
  celebracion: string | null;
  memorias: string[];
  citas: string[];
  lecturas: LecturasCea | null;
  /** El día completo como figura en el PDF. */
  texto: string;
}

interface DiaCeaJson {
  fecha: string;
  rango: string | null;
  color: string;
  celebracion: string | null;
  memorias?: string[];
  citas?: string[];
  lecturas?: {
    primera: string;
    salmo: string;
    segunda?: string | null;
    evangelio: string;
  } | null;
  texto?: string;
}

/** Años con calendario incluido. Para sumar uno: agregar el JSON y la entrada del mapa. */
export const ANIOS_DISPONIBLES = [2026, 2027];

// Metro resuelve los JSON como módulos: cada año se carga una sola vez con el bundle.
const CALENDARIOS: Record<number, { dias: DiaCeaJson[] }> = {
  2026: require("@/assets/calendario/cea-2026.json"),
  2027: require("@/assets/calendario/cea-2027.json"),
};

const cache = new Map<number, Map<string, DiaCea>>();

/** Día del calendario de la CEA; null si el año no está incluido. */
export function diaCea(fecha: Fecha): DiaCea | null {
  return anio(fecha.y).get(aIso(fecha)) ?? null;
}

function anio(n: number): Map<string, DiaCea> {
  const ya = cache.get(n);
  if (ya) return ya;
  const json = CALENDARIOS[n];
  const mapa = new Map<string, DiaCea>();
  if (json) {
    for (const d of json.dias ?? []) {
      const f = parsearFecha(d.fecha);
      if (!f) continue;
      mapa.set(d.fecha, {
        fecha: f,
        rango: textoOpcional(d.rango),
        color: d.color,
        celebracion: textoOpcional(d.celebracion),
        memorias: d.memorias ?? [],
        citas: d.citas ?? [],
        lecturas: d.lecturas
          ? {
              primera: d.lecturas.primera,
              salmo: d.lecturas.salmo,
              segunda: textoOpcional(d.lecturas.segunda ?? null),
              evangelio: d.lecturas.evangelio,
            }
          : null,
        texto: d.texto ?? "",
      });
    }
  }
  cache.set(n, mapa);
  return mapa;
}

function textoOpcional(t: string | null | undefined): string | null {
  if (t === null || t === undefined) return null;
  return t.length > 0 ? t : null;
}

// ─── Nombres legibles ─────────────────────────────────────────────────────────

const PALABRAS_MENORES = new Set(["de", "del", "la", "las", "los", "el", "y", "o", "en", "a", "al"]);

/** Domingos que el PDF titula sin la palabra: «3º DURANTE EL AÑO», «1º DE ADVIENTO». */
const DOMINGO_NUMERADO = /^(\d+(?:º|er|°))\s+(DURANTE EL AÑO|DE .+)$/;

/**
 * Pasa el título en mayúsculas del PDF a la forma de lectura: «EPIFANÍA DEL SEÑOR» →
 * «Epifanía del Señor»; «3º DURANTE EL AÑO» → «3º domingo durante el año».
 */
export function nombreCelebracion(titulo: string, fecha: Fecha): string {
  const numerado = DOMINGO_NUMERADO.exec(titulo.trim());
  if (numerado && diaDeSemana0(fecha) === 0) {
    const [, ordinal, resto] = numerado;
    const tiempo = resto === "DURANTE EL AÑO" ? "durante el año" : aTitulo(resto);
    return `${ordinal} domingo ${tiempo}`;
  }
  const enTitulo = aTitulo(titulo);
  return enTitulo.charAt(0).toUpperCase() + enTitulo.slice(1);
}

const ROMANO = /^[IVXLC]+[,.]?$/;

function aTitulo(texto: string): string {
  return texto
    .split(" ")
    .map((palabra) => {
      const minuscula = palabra.toLowerCase();
      if (ROMANO.test(palabra) && palabra.length > 1) return palabra;
      if (PALABRAS_MENORES.has(minuscula) || !/[a-záéíóúüñA-ZÁÉÍÓÚÜÑ]/.test(palabra.charAt(0))) {
        return minuscula;
      }
      return minuscula.charAt(0).toUpperCase() + minuscula.slice(1);
    })
    .join(" ");
}

function diaDeSemana0(f: Fecha): number {
  return new Date(Date.UTC(f.y, f.m - 1, f.d, 12)).getUTCDay();
}

// ─── Datos derivados (los getters del data class de Kotlin) ──────────────────

function esMemoriaObligatoria(dia: DiaCea): boolean {
  return dia.rango?.startsWith("Memoria obligatoria") ?? false;
}

/**
 * Nombre del día para el encabezado: la celebración o la memoria obligatoria. En las
 * ferias es null y manda el nombre de la semana (las memorias libres son opcionales y
 * no dan nombre al día).
 */
export function nombreDe(dia: DiaCea): string | null {
  const celebracion = dia.celebracion ? nombreCelebracion(dia.celebracion, dia.fecha) : null;
  if (celebracion) return celebracion;
  if (esMemoriaObligatoria(dia)) return dia.memorias[0] ?? null;
  return null;
}

/** Línea de apoyo: «Solemnidad», «Memoria obligatoria» o «Memoria libre: San …». */
export function detalleDe(dia: DiaCea): string | null {
  if (dia.celebracion) return dia.rango;
  if (esMemoriaObligatoria(dia)) return "Memoria obligatoria";
  if (dia.memorias.length > 0) {
    const santos = dia.memorias.map((s) => s.replace(/[[\]]/g, "").trim()).join(" · ");
    if (dia.rango?.includes("Memoria libre")) return `Memoria libre: ${santos}`;
    return santos;
  }
  return null;
}

export type ColorCea = "blanco" | "verde" | "morado" | "rojo" | "rosa";

/** Color para pintar: el primero cuando el calendario da dos a elección. */
export function colorLiturgicoDe(dia: DiaCea): ColorCea | null {
  switch (dia.color.split(" o ")[0].trim().toLowerCase()) {
    case "blanco":
      return "blanco";
    case "verde":
      return "verde";
    case "morado":
      return "morado";
    case "rojo":
      return "rojo";
    case "rosado":
    case "rosa":
      return "rosa";
    default:
      return null;
  }
}
