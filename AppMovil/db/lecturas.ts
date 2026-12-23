/**
 * Lecturas de la Misa. Puerto de `data/repository/LecturasDelDiaRepository.kt`:
 * `getLecturasDelDia` resuelve las lecturas de cualquier fecha combinando tres fuentes:
 *
 * 1. el texto del leccionario argentino de la base, si su cita es la del calendario de la
 *    CEA o si la CEA no tiene ese año;
 * 2. el texto guardado en `lecturas` (Vatican News), si es el pasaje de la cita oficial;
 * 3. el pasaje armado desde la Biblia con la cita oficial.
 *
 * El comentario del Papa y el aleluya guardados solo se muestran si el Evangelio que queda
 * es el mismo pasaje que el guardado.
 */

import { type SQLiteDatabase } from "expo-sqlite";
import type { Lectura } from "@/types";
import {
  type DiaCea,
  colorLiturgicoDe,
  detalleDe,
  diaCea,
  nombreDe,
} from "@/db/calendario-aea";
import {
  lecturasLeccionario,
  seccionDe,
  type CelebracionLeccionario,
} from "@/db/leccionario";
import { citasDeCita, textoDeCita } from "@/db/texto-biblico";
import {
  empiezaEn,
  encabezadoDeCita,
  similitud,
} from "@/utils/citas-biblicas";
import { parsearFecha } from "@/utils/calendario-liturgico";
import { detectSeason, parseWeekNumber, isSunday } from "@/utils/seasons";

/** Lectura guardada en la tabla `lecturas` (Vatican News). */
export async function getLecturaDelDia(db: SQLiteDatabase, fecha: string): Promise<Lectura | null> {
  return db.getFirstAsync<Lectura>("SELECT * FROM lecturas WHERE fecha = ?", [fecha]);
}

/** Fallback para deducir el tiempo litúrgico de la lectura más cercana guardada. */
export async function getSeasonFromNearestLectura(
  db: SQLiteDatabase,
  fecha: string,
): Promise<{ season: string; week: number; isSunday: boolean } | null> {
  const prev = await db.getFirstAsync<{ titulo_misa: string }>(
    "SELECT titulo_misa FROM lecturas WHERE titulo_misa IS NOT NULL AND fecha < ? ORDER BY fecha DESC LIMIT 1",
    [fecha],
  );
  const next = await db.getFirstAsync<{ titulo_misa: string }>(
    "SELECT titulo_misa FROM lecturas WHERE titulo_misa IS NOT NULL AND fecha > ? ORDER BY fecha LIMIT 1",
    [fecha],
  );
  for (const row of [prev, next]) {
    if (row?.titulo_misa) {
      const s = detectSeason(row.titulo_misa);
      if (s) return { season: s, week: parseWeekNumber(row.titulo_misa), isSunday: isSunday(row.titulo_misa) };
    }
  }
  return null;
}

// ─── Lecturas resueltas ───────────────────────────────────────────────────────

export type SeccionLectura = "L1" | "SAL" | "L2" | "EV";

export interface LecturasDelDia {
  lectura: Lectura | null;
  diaCea: DiaCea | null;
  /** Secciones cuyo texto se armó desde la Biblia con la cita oficial (se avisa en pantalla). */
  armadas: SeccionLectura[];
  /** Secciones tomadas del leccionario oficial de la base. */
  delLeccionario: SeccionLectura[];
}

/**
 * Proporción mínima de palabras del texto bíblico que aparecen en el guardado para
 * considerarlos el mismo pasaje. Medido en 2026: el mismo pasaje en otra traducción
 * da 0,29 o más; un pasaje distinto, 0,2 o menos.
 */
const UMBRAL_MISMO_PASAJE = 0.25;

/** «Génesis 49, 1-2. 8-10» en la primera línea y el texto debajo (formato de `lecturas`). */
function conCita(l: { cita: string | null; texto: string }): string {
  return l.cita === null || l.cita.trim() === "" ? l.texto : `${l.cita}\n${l.texto}`;
}

export async function getLecturasDelDia(db: SQLiteDatabase, fecha: string): Promise<LecturasDelDia> {
  const guardada = await getLecturaDelDia(db, fecha);
  const f = parsearFecha(fecha);
  const cea = f ? diaCea(f) : null;
  const citas = cea?.lecturas ?? null;
  let lecc: CelebracionLeccionario | null = null;
  if (f) {
    lecc = (await lecturasLeccionario(db, f))?.principal ?? null;
  }
  if (!citas && !lecc) return { lectura: guardada, diaCea: cea, armadas: [], delLeccionario: [] };

  const armadas = new Set<SeccionLectura>();
  const oficiales = new Set<SeccionLectura>();

  const coincide = async (l: { libro: string | null; capitulo: number | null; versiculo: number | null }, cita: string): Promise<boolean> => {
    const parseadas = await citasDeCita(db, cita);
    return parseadas.some((c) => empiezaEn(l, c));
  };

  const seccion = async (
    clave: SeccionLectura,
    cita: string | null | undefined,
    guardado: string | null | undefined,
  ): Promise<string | null> => {
    const delLeccionario = lecc ? seccionDe(lecc, clave) : null;
    if (delLeccionario && (!cita || (await coincide(delLeccionario, cita)))) {
      oficiales.add(clave);
      return conCita(delLeccionario);
    }
    if (!cita) return guardado ?? null;
    const texto = await textoDeCita(db, cita);
    if (!texto) return guardado ?? null;
    const g = guardado?.trim();
    if (g && similitud(texto, g) >= UMBRAL_MISMO_PASAJE) return guardado ?? null;
    armadas.add(clave);
    return `${encabezadoDeCita(cita)}\n${texto}`;
  };

  const primera = await seccion("L1", citas?.primera, guardada?.primera_lectura);
  const salmo = await seccion("SAL", citas?.salmo, guardada?.salmo);
  const segunda = await seccion("L2", citas?.segunda, guardada?.segunda_lectura);
  const evangelio = await seccion("EV", citas?.evangelio, guardada?.evangelio);

  if (armadas.size === 0 && oficiales.size === 0) {
    return { lectura: guardada, diaCea: cea, armadas: [], delLeccionario: [] };
  }

  // El aleluya y el comentario acompañan al Evangelio guardado: si quedó otro pasaje,
  // ya no corresponden.
  const mismoEvangelio = guardada?.evangelio
    ? evangelio !== null &&
      (evangelio === guardada.evangelio || similitud(evangelio, guardada.evangelio) >= UMBRAL_MISMO_PASAJE)
    : false;

  const ref = (
    clave: SeccionLectura,
    guardado: string | null | undefined,
    claveLeccionario: string,
  ): string | null => {
    if (oficiales.has(clave)) return (lecc ? seccionDe(lecc, claveLeccionario)?.encabezado : null) ?? null;
    if (armadas.has(clave)) return null;
    return guardado ?? null;
  };

  const lectura: Lectura = {
    id: guardada?.id ?? -1,
    fecha,
    url: guardada?.url ?? null,
    titulo_misa: (cea ? nombreDe(cea) : null) ?? guardada?.titulo_misa ?? lecc?.nombre ?? null,
    primera_lectura_ref: ref("L1", guardada?.primera_lectura_ref, "L1"),
    primera_lectura: primera,
    salmo,
    aleluia: oficiales.has("EV")
      ? (lecc ? seccionDe(lecc, "ACL")?.texto : null) ?? null
      : mismoEvangelio
        ? guardada?.aleluia ?? null
        : null,
    evangelio_ref: ref("EV", guardada?.evangelio_ref, "EV"),
    evangelio,
    comentario_papal: mismoEvangelio ? guardada?.comentario_papal ?? null : null,
    segunda_lectura_ref: ref("L2", guardada?.segunda_lectura_ref, "L2"),
    segunda_lectura: segunda,
    creado_en: guardada?.creado_en ?? null,
  };
  return {
    lectura,
    diaCea: cea,
    armadas: [...armadas],
    delLeccionario: [...oficiales],
  };
}

// ─── Datos derivados del día CEA (compatibilidad con las pantallas) ───────────

export function nombreDelDiaCea(cea: DiaCea): string | null {
  return nombreDe(cea);
}

export function detalleDelDiaCea(cea: DiaCea): string | null {
  return detalleDe(cea);
}

export function colorDelDiaCea(cea: DiaCea): string | null {
  return colorLiturgicoDe(cea);
}
