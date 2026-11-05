import { BIBLE_TABLES, type BibliaVersion } from "@/db/biblia";

export type CodigoTraduccion = "BPD" | "NAVARRA";

export interface Traduccion {
  codigo: CodigoTraduccion;
  nombre: string;
  /** Etiqueta corta para las tarjetas. */
  corto: string;
  /** Tabla SQLite de contenido (whitelist, nunca viene del usuario). */
  tabla: string;
  version: BibliaVersion;
  disponible: boolean;
}

/**
 * Las traducciones son estáticas y viven en el código, no en la BD de
 * contenido: `iglesia_digital.db` se recopia desde el asset y borraría
 * cualquier fila agregada en runtime.
 *
 * Para sumar una traducción: crear su tabla en el asset con las mismas
 * columnas que `biblia_pueblo_dios` y agregarla acá con `disponible: true`
 * (solo con licencia obtenida).
 */
export const TRADUCCIONES: readonly Traduccion[] = [
  {
    codigo: "BPD",
    nombre: "Libro del Pueblo de Dios",
    corto: "BPD",
    tabla: BIBLE_TABLES.pueblo,
    version: "pueblo",
    disponible: true,
  },
  {
    codigo: "NAVARRA",
    nombre: "Biblia de Navarra",
    corto: "Navarra",
    tabla: BIBLE_TABLES.navarra,
    version: "navarra",
    disponible: true,
  },
];

export const TRADUCCION_DEFAULT: CodigoTraduccion = "BPD";

export function traduccionPorCodigo(
  codigo: string | null | undefined,
): Traduccion | undefined {
  return TRADUCCIONES.find((t) => t.codigo === codigo && t.disponible);
}

/** `biblia_version` guarda "pueblo" / "navarra". */
export function traduccionPorVersion(
  version: string | null | undefined,
): Traduccion | undefined {
  return TRADUCCIONES.find((t) => t.version === version && t.disponible);
}

export function traduccionesDisponibles(): Traduccion[] {
  return TRADUCCIONES.filter((t) => t.disponible);
}
