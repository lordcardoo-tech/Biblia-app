/**
 * Texto de citas bíblicas en *El Libro del Pueblo de Dios*, la Biblia del leccionario
 * argentino. Puerto de `TextoBiblicoRepository` (`LecturasDelDiaRepository.kt`).
 */

import { type SQLiteDatabase } from "expo-sqlite";
import {
  type CitaBiblica,
  LIBRO_SALMOS,
  parsearCitaBiblica,
  limpiarVersiculoDeSalmo,
  tocaCapituloExcluido,
} from "@/utils/citas-biblicas";

let librosCache: string[] | null = null;

/** Los libros de la Biblia del Pueblo de Dios (para resolver los nombres de las citas). */
export async function librosBiblia(db: SQLiteDatabase): Promise<string[]> {
  if (librosCache) return librosCache;
  const filas = await db.getAllAsync<{ libro: string }>(
    "SELECT DISTINCT libro FROM biblia_pueblo_dios ORDER BY libro",
  );
  librosCache = filas.map((f) => f.libro);
  return librosCache;
}

export function reiniciarCacheBiblia(): void {
  librosCache = null;
}

/**
 * Texto completo de la cita, o null si no se puede armar entero: cita ilegible, capítulo
 * excluido o algún versículo que falta. Nunca devuelve un texto parcial.
 */
export async function textoDeCita(db: SQLiteDatabase, cita: string): Promise<string | null> {
  try {
    const libros = await librosBiblia(db);
    const parseada = parsearCitaBiblica(cita, libros);
    if (!parseada) return null;
    if (tocaCapituloExcluido(parseada)) return null;
    return leerCita(db, parseada);
  } catch (e: unknown) {
    if (__DEV__) console.warn("[texto-biblico]", cita, e instanceof Error ? e.message : e);
    return null;
  }
}

/** Cada alternativa («o bien») de la cita, parseada; vacía si no se entiende ninguna. */
export async function citasDeCita(db: SQLiteDatabase, cita: string): Promise<CitaBiblica[]> {
  try {
    const libros = await librosBiblia(db);
    return cita
      .split(" o bien ")
      .map((parte) => parsearCitaBiblica(parte.trim(), libros))
      .filter((c): c is CitaBiblica => c !== null);
  } catch (e: unknown) {
    if (__DEV__) console.warn("[texto-biblico]", cita, e instanceof Error ? e.message : e);
    return [];
  }
}

async function leerCita(db: SQLiteDatabase, cita: CitaBiblica): Promise<string | null> {
  const versiculos: string[] = [];
  for (const tramo of cita.tramos) {
    const hasta = tramo.hasta ?? Number.MAX_SAFE_INTEGER;
    const filas = await db.getAllAsync<{ versiculo: number; texto: string | null }>(
      "SELECT versiculo, texto FROM biblia_pueblo_dios WHERE libro = ? AND capitulo = ? " +
        "AND versiculo BETWEEN ? AND ? ORDER BY versiculo",
      [cita.libro, tramo.capitulo, tramo.desde, hasta],
    );
    if (filas.length === 0) return null;
    const hastaReal = tramo.hasta ?? filas[filas.length - 1].versiculo;
    // A la Biblia de la app le faltan algunos versículos (p. ej. Mateo 21, 43-44):
    // un hueco anula la cita entera.
    const esperados: number[] = [];
    for (let v = tramo.desde; v <= hastaReal; v++) esperados.push(v);
    if (
      filas.length !== esperados.length ||
      filas.some((f, i) => f.versiculo !== esperados[i]) ||
      filas.some((f) => (f.texto ?? "").trim() === "")
    ) {
      return null;
    }
    for (const f of filas) {
      const texto = (f.texto ?? "").trim();
      if (texto === "") continue;
      versiculos.push(esSalmo(cita) ? limpiarVersiculoDeSalmo(texto, f.versiculo) : texto);
    }
  }
  const limpios = versiculos.filter((v) => v.trim() !== "");
  return limpios.join(esSalmo(cita) ? "\n" : " ");
}

function esSalmo(cita: CitaBiblica): boolean {
  return cita.libro === LIBRO_SALMOS;
}
