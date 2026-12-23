import { type SQLiteDatabase } from "expo-sqlite";
import type { MisalPropioEntry, MisalOrdinarioBlock, MisalPrefacio, MisalPlegaria, MisalGuiaEntry, MisalSearchResult } from "@/types";
import { type Fecha, parsearFecha } from "@/utils/calendario-liturgico";
import { clavesLeccionario, claveDelMisal } from "@/utils/clave-leccionario";
import { REGLAS_ARGENTINA } from "@/utils/calendario-liturgico";

export async function getMisalTemporadas(db: SQLiteDatabase): Promise<{ temporada: string; temporada_label: string; count: number }[]> {
  return db.getAllAsync<{ temporada: string; temporada_label: string; count: number }>(
    "SELECT temporada, temporada_label, COUNT(*) as count FROM misal_propio GROUP BY temporada ORDER BY MIN(id)",
  );
}

export async function getMisalPropio(db: SQLiteDatabase, temporada: string): Promise<MisalPropioEntry[]> {
  return db.getAllAsync<MisalPropioEntry>(
    "SELECT id, temporada, temporada_label, dia, colecta, oracion_ofrendas, postcomunion, prefacio, antifona_entrada, antifona_comunion FROM misal_propio WHERE temporada = ? ORDER BY id",
    [temporada],
  );
}

export async function getMisalPropioDetalle(db: SQLiteDatabase, id: number): Promise<MisalPropioEntry | null> {
  return db.getFirstAsync<MisalPropioEntry>(
    "SELECT id, temporada, temporada_label, dia, colecta, oracion_ofrendas, postcomunion, prefacio, antifona_entrada, antifona_comunion FROM misal_propio WHERE id = ?",
    [id],
  );
}

export async function getMisalPropioPorSemana(db: SQLiteDatabase, temporada: string, semana: number): Promise<MisalPropioEntry | null> {
  if (temporada === "ordinario" && semana > 0 && semana <= 34) {
    return getMisalPropioPorClave(db, `dda:dom:${semana}`);
  }
  return null;
}

/**
 * Formulario del Propio del Tiempo para la fecha (Misal Romano, 3.ª edición argentina),
 * con las mismas claves que el leccionario (`clavesLeccionario`). Las ferias del Tiempo
 * durante el año usan el formulario de su semana y las de Navidad, el del día de la
 * semana. En las solemnidades y fiestas de los santos devuelve null: su propio está en
 * `misal_santos`. Puerto de `LiturgiaRepository.getMisalPropio`.
 */
export async function getMisalPropioDelDia(db: SQLiteDatabase, fechaIso: string): Promise<MisalPropioEntry | null> {
  const fecha = parsearFecha(fechaIso);
  if (!fecha) return null;
  try {
    for (const clave of clavesLeccionario(fecha, REGLAS_ARGENTINA)) {
      const delMisal = claveDelMisal(clave, fecha);
      const propio = await getMisalPropioPorClave(db, delMisal);
      if (propio) return propio;
      if (clave.startsWith("md:")) return null;
    }
  } catch (e: unknown) {
    if (__DEV__) console.warn("[misal]", fechaIso, e instanceof Error ? e.message : e);
  }
  return null;
}

/** Formulario por clave del leccionario; entre varias Misas del día manda la del día. */
async function getMisalPropioPorClave(db: SQLiteDatabase, clave: string): Promise<MisalPropioEntry | null> {
  const filas = await db.getAllAsync<MisalPropioEntry & { variante: string | null }>(
    "SELECT id, temporada, temporada_label, dia, variante, colecta, oracion_ofrendas, postcomunion, prefacio, antifona_entrada, antifona_comunion FROM misal_propio WHERE clave = ? ORDER BY id",
    [clave],
  );
  if (filas.length === 0) return null;
  const elegida = filas.reduce((a, b) => (prioridadVariante(b.variante) < prioridadVariante(a.variante) ? b : a));
  return elegida;
}

/** Entre varias Misas del mismo día manda la del día (o la vespertina del Jueves Santo). */
function prioridadVariante(variante: string | null): number {
  const l = variante?.toLowerCase();
  if (!l) return 0;
  if (l === "misa del día" || l === "misa" || l === "misa vespertina" || l.startsWith("misa del día")) return 0;
  if (l.includes("vigilia")) return 2;
  return 1;
}

/** El formulario de una celebración concreta por su clave (para la sección Misal). */
export async function getMisalPropioPorClavePublico(db: SQLiteDatabase, clave: string): Promise<MisalPropioEntry | null> {
  return getMisalPropioPorClave(db, clave);
}

/** Bloques ordenados del formulario (rúbricas, rótulos y textos). */
export interface MisalBloque {
  tipo: string;
  etiqueta?: string;
  cita?: string;
  texto?: string;
  rol?: string;
}

export async function getMisalBloques(db: SQLiteDatabase, id: number): Promise<MisalBloque[]> {
  const fila = await db.getFirstAsync<{ bloques: string | null }>(
    "SELECT bloques FROM misal_propio WHERE id = ?",
    [id],
  );
  if (!fila?.bloques) return [];
  try {
    const parseado: unknown = JSON.parse(fila.bloques);
    return Array.isArray(parseado) ? (parseado as MisalBloque[]) : [];
  } catch (e: unknown) {
    if (__DEV__) console.warn("[misal] bloques", e instanceof Error ? e.message : e);
    return [];
  }
}

/** Fecha estructurada para las funciones de claves (helper de las pantallas). */
export function fechaDe(iso: string): Fecha | null {
  return parsearFecha(iso);
}

export async function getMisalOrdinarioPorSeccion(db: SQLiteDatabase, seccion: string): Promise<MisalOrdinarioBlock[]> {
  return db.getAllAsync<MisalOrdinarioBlock>(
    "SELECT id, seccion, subseccion, rol, texto, orden FROM misal_ordinario WHERE seccion = ? ORDER BY orden",
    [seccion],
  );
}

export async function getMisalOrdinarioSecciones(db: SQLiteDatabase): Promise<{ seccion: string; count: number }[]> {
  return db.getAllAsync<{ seccion: string; count: number }>(
    "SELECT seccion, COUNT(*) as count FROM misal_ordinario GROUP BY seccion ORDER BY MIN(orden)",
  );
}

export async function getMisalPrefacios(db: SQLiteDatabase): Promise<MisalPrefacio[]> {
  return db.getAllAsync<MisalPrefacio>(
    "SELECT id, titulo, texto FROM misal_prefacios ORDER BY id",
  );
}

export async function getMisalPrefacioDetalle(db: SQLiteDatabase, id: number): Promise<MisalPrefacio | null> {
  return db.getFirstAsync<MisalPrefacio>(
    "SELECT id, titulo, texto FROM misal_prefacios WHERE id = ?",
    [id],
  );
}

export async function getMisalPlegarias(db: SQLiteDatabase): Promise<MisalPlegaria[]> {
  return db.getAllAsync<MisalPlegaria>(
    "SELECT id, nombre, texto FROM misal_plegarias ORDER BY id",
  );
}

export async function getMisalPlegariaDetalle(db: SQLiteDatabase, id: number): Promise<MisalPlegaria | null> {
  return db.getFirstAsync<MisalPlegaria>(
    "SELECT id, nombre, texto FROM misal_plegarias WHERE id = ?",
    [id],
  );
}

export async function getMisalOrdinarioDetalle(db: SQLiteDatabase, id: number): Promise<MisalOrdinarioBlock | null> {
  return db.getFirstAsync<MisalOrdinarioBlock>(
    "SELECT id, seccion, subseccion, rol, texto, orden FROM misal_ordinario WHERE id = ?",
    [id],
  );
}

export async function getMisalGuiaSecciones(db: SQLiteDatabase): Promise<{ seccion: string; count: number }[]> {
  return db.getAllAsync<{ seccion: string; count: number }>(
    "SELECT seccion, COUNT(*) as count FROM misal_guia GROUP BY seccion ORDER BY MIN(orden)",
  );
}

export async function getMisalGuiaPorSeccion(db: SQLiteDatabase, seccion: string): Promise<MisalGuiaEntry[]> {
  return db.getAllAsync<MisalGuiaEntry>(
    "SELECT id, seccion, titulo, texto, orden FROM misal_guia WHERE seccion = ? ORDER BY orden",
    [seccion],
  );
}

export async function searchMisalTodo(
  db: SQLiteDatabase,
  termino: string,
): Promise<MisalSearchResult[]> {
  const results: MisalSearchResult[] = [];
  try {
    const propio = await db.getAllAsync<MisalSearchResult>(
      "SELECT 'propio' as tipo, id, COALESCE(dia,'') as titulo, COALESCE(colecta,'') as preview FROM misal_propio_fts WHERE misal_propio_fts MATCH ? ORDER BY rank LIMIT 20", [termino]);
    results.push(...propio);
  } catch {}
  try {
    const ordinario = await db.getAllAsync<MisalSearchResult>(
      "SELECT 'ordinario' as tipo, id, COALESCE(seccion,'') as titulo, COALESCE(texto,'') as preview FROM misal_ordinario_fts WHERE misal_ordinario_fts MATCH ? ORDER BY rank LIMIT 20", [termino]);
    results.push(...ordinario);
  } catch {}
  try {
    const prefacios = await db.getAllAsync<MisalSearchResult>(
      "SELECT 'prefacio' as tipo, id, COALESCE(titulo,'') as titulo, COALESCE(texto,'') as preview FROM misal_prefacios_fts WHERE misal_prefacios_fts MATCH ? ORDER BY rank LIMIT 20", [termino]);
    results.push(...prefacios);
  } catch {}
  try {
    const plegarias = await db.getAllAsync<MisalSearchResult>(
      "SELECT 'plegaria' as tipo, id, COALESCE(nombre,'') as titulo, COALESCE(texto,'') as preview FROM misal_plegarias_fts WHERE misal_plegarias_fts MATCH ? ORDER BY rank LIMIT 20", [termino]);
    results.push(...plegarias);
  } catch {}
  return results;
}


