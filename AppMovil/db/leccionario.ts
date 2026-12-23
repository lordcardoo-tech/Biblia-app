/**
 * Leccionario argentino completo (tablas `leccionario_*`, desde curas.com.ar con las
 * herramientas de la app Android): lecturas de cualquier fecha sin depender de la tabla
 * `lecturas`. La celebración se elige con `clavesLeccionario` (calendario de la Argentina)
 * y, entre las que comparten clave, por ciclo dominical A/B/C y año ferial I/II.
 *
 * Puerto de `data/repository/LeccionarioRepository.kt`.
 */

import { type SQLiteDatabase } from "expo-sqlite";
import {
  type Fecha,
  REGLAS_ARGENTINA,
  type ReglasRegionales,
  cicloDominical,
  cicloFerial,
  sumarDias,
} from "@/utils/calendario-liturgico";
import {
  clavesLeccionario,
  celebracionLocalPrecede,
} from "@/utils/clave-leccionario";
import { esCelebracionFijaGeneral } from "@/utils/calendario-liturgico";

/** Una lectura del leccionario: 1ª lectura, salmo, aclamación, Evangelio… */
export interface LecturaLeccionario {
  /** `L1`, `SAL`, `L2`, `SEC` (secuencia), `ACL` (aclamación), `EV`; `L3`… en las vigilias. */
  seccion: string;
  /** 0 = texto principal; 1, 2… = «O bien», «O bien más breve». */
  opcion: number;
  etiqueta: string | null;
  /** «Lectura del libro del Génesis». */
  encabezado: string | null;
  /** «Génesis 49, 1-2. 8-10», «Salmo 71 (72), 1-4ab». */
  cita: string | null;
  libro: string | null;
  capitulo: number | null;
  versiculo: number | null;
  /** «El cetro no se apartará de Judá». */
  titulo: string | null;
  /** Texto oficial; las rúbricas van marcadas ‹r›…‹/r›. */
  texto: string;
}

export interface CelebracionLeccionario {
  id: string;
  nombre: string;
  /** «Misa del día», «Misa de la vigilia», «En la procesión de ramos»… */
  variante: string | null;
  ciclo: string | null;
  anio: string | null;
  rango: string | null;
  nota: string | null;
  lecturas: LecturaLeccionario[];
}

/** Texto principal de la sección (opción 0), o null si la celebración no la tiene. */
export function seccionDe(c: CelebracionLeccionario, clave: string): LecturaLeccionario | null {
  return c.lecturas.find((l) => l.seccion === clave && l.opcion === 0) ?? null;
}

/** Lecturas del leccionario para una fecha: la celebración que manda y las otras Misas. */
export interface LecturasLeccionario {
  clave: string;
  principal: CelebracionLeccionario;
  /** Otras Misas del mismo día (vigilia, noche, aurora) o lecturas a elección. */
  otras: CelebracionLeccionario[];
}

const FIESTAS_ARGENTINAS = new Set(["04-27"]);

/** Memorias obligatorias cuyas lecturas propias usa el calendario de la CEA. */
const MEMORIAS_CON_LECTURAS_PROPIAS = new Set(["01-26", "06-11"]);

export async function lecturasLeccionario(
  db: SQLiteDatabase,
  fecha: Fecha,
  reglas: ReglasRegionales = REGLAS_ARGENTINA,
): Promise<LecturasLeccionario | null> {
  try {
    const local = localDelDia(db, fecha, reglas);
    if (local) return local;
    for (const clave of clavesLeccionario(fecha, reglas)) {
      const todas = await celebraciones(db, clave);
      const otras = await otrasMisas(db, clave);
      const elegida = elegir(clave, [...todas, ...otras], fecha);
      if (elegida) return elegida;
    }
    return null;
  } catch (e: unknown) {
    if (__DEV__) console.warn("[leccionario]", fecha, e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * Celebraciones de fecha fija que no resuelve el Calendario Romano General: las
 * solemnidades y fiestas propias de la Argentina (Luján, Santa Rosa de Lima, Guadalupe,
 * Santo Toribio) y las dos memorias obligatorias con lecturas propias que el calendario
 * de la CEA manda leer (Timoteo y Tito, Bernabé). Las demás memorias van con la feria:
 * así lo hace la CEA en las 88 restantes de 2026 y 2027.
 */
async function localDelDia(
  db: SQLiteDatabase,
  fecha: Fecha,
  reglas: ReglasRegionales,
): Promise<LecturasLeccionario | null> {
  if (esCelebracionFijaGeneral(fecha.m, fecha.d)) return null;
  const mesDia = `${String(fecha.m).padStart(2, "0")}-${String(fecha.d).padStart(2, "0")}`;
  const clave = `md:${mesDia}`;
  const propias = (await celebraciones(db, clave)).filter(
    (c) =>
      c.rango === "Solemnidad" ||
      c.rango === "Fiesta" ||
      FIESTAS_ARGENTINAS.has(mesDia) ||
      MEMORIAS_CON_LECTURAS_PROPIAS.has(mesDia),
  );
  const primera = propias[0];
  if (!primera) return null;
  if (!celebracionLocalPrecede(fecha, primera.rango === "Solemnidad", reglas)) return null;
  return elegir(clave, propias, fecha);
}

/**
 * Misas del mismo día que el leccionario guarda con otra clave: la Misa crismal del
 * Jueves Santo y las vigilias de las solemnidades (`md:12-24v` para el 25/12).
 */
async function otrasMisas(db: SQLiteDatabase, clave: string): Promise<CelebracionLeccionario[]> {
  if (clave === "jueves-santo") return celebraciones(db, "crismal");
  const md = /^md:(\d\d)-(\d\d)$/.exec(clave);
  if (!md) return [];
  const anterior = sumarDias({ y: 2001, m: Number(md[1]), d: Number(md[2]) }, -1);
  return celebraciones(db, `md:${String(anterior.m).padStart(2, "0")}-${String(anterior.d).padStart(2, "0")}v`);
}

function elegir(
  clave: string,
  todas: CelebracionLeccionario[],
  fecha: Fecha,
): LecturasLeccionario | null {
  let candidatas = todas;
  if (candidatas.some((c) => c.ciclo !== null)) {
    const ciclo = cicloDominical(fecha);
    candidatas = candidatas.filter((c) => c.ciclo === null || c.ciclo === ciclo);
  }
  if (candidatas.some((c) => c.anio !== null)) {
    const anio = cicloFerial(fecha);
    candidatas = candidatas.filter((c) => c.anio === null || c.anio === anio);
  }
  if (candidatas.length === 0) return null;
  const principal = candidatas.reduce((a, b) => (prioridadDeVariante(b.variante) < prioridadDeVariante(a.variante) ? b : a));
  return { clave, principal, otras: candidatas.filter((c) => c !== principal) };
}

async function celebraciones(db: SQLiteDatabase, clave: string): Promise<CelebracionLeccionario[]> {
  const filas = await db.getAllAsync<{
    id: string;
    nombre: string;
    variante: string | null;
    ciclo: string | null;
    anio: string | null;
    rango: string | null;
    nota: string | null;
    orden: number;
  }>(
    "SELECT c.id, c.nombre, c.variante, c.ciclo, c.anio, c.rango, c.nota, c.orden " +
      "FROM leccionario_clave k JOIN leccionario_celebracion c ON c.id = k.celebracion_id " +
      "WHERE k.clave = ? ORDER BY c.orden",
    [clave],
  );
  return Promise.all(
    filas.map(async (f) => ({
      id: f.id,
      nombre: f.nombre,
      variante: f.variante,
      ciclo: f.ciclo,
      anio: f.anio,
      rango: f.rango,
      nota: f.nota,
      lecturas: await lecturasDe(db, f.id),
    })),
  );
}

async function lecturasDe(db: SQLiteDatabase, id: string): Promise<LecturaLeccionario[]> {
  return db.getAllAsync<LecturaLeccionario>(
    "SELECT seccion, opcion, etiqueta, encabezado, cita_legible AS cita, libro, capitulo, " +
      "versiculo, titulo, COALESCE(texto, '') AS texto FROM leccionario_lectura " +
      "WHERE celebracion_id = ? ORDER BY orden, opcion",
    [id],
  );
}

/**
 * Entre varias Misas del mismo día manda la del día: la vigilia, la de la noche o
 * de la aurora, la procesión de ramos y las fórmulas alternativas quedan en `otras`.
 */
function prioridadDeVariante(variante: string | null): number {
  const v = variante?.toLowerCase();
  if (!v) return 0;
  if (v === "misa" || v.startsWith("misa del día") || v === "feria de navidad") return 0;
  if (v.includes("si la epifanía") || v.startsWith("o bien") || v.startsWith("opción")) return 3;
  if (v.includes("vigilia") || v.includes("procesión")) return 2;
  return 1;
}
