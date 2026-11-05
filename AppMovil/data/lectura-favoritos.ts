import type { SQLiteDatabase } from "expo-sqlite";
import { getVersiculosPorTramos } from "@/db/biblia";
import type { Verse } from "@/types";
import type { Favorito } from "@/data/favoritos";
import {
  traduccionPorCodigo,
  type CodigoTraduccion,
  type Traduccion,
} from "@/data/traducciones";

export interface LecturaFavorito {
  versiculos: Verse[];
  /** true si la traducción activa no tiene todos los versículos del favorito. */
  faltan: boolean;
  traduccion: Traduccion;
}

export function contarVersiculosEsperados(
  tramos: [number, number][],
): number {
  return tramos.reduce(
    (total, [inicio, fin]) => total + Math.max(0, fin - inicio + 1),
    0,
  );
}

/** Une el texto de varios versículos en un párrafo. */
export function textoPlano(versiculos: Verse[]): string {
  return versiculos
    .map((v) => v.texto)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resuelve el texto de un favorito bíblico en la traducción pedida.
 * Devuelve null para favoritos que no son de Biblia o si la traducción
 * no está disponible.
 */
export async function leerFavorito(
  db: SQLiteDatabase,
  favorito: Favorito,
  codigo: CodigoTraduccion,
): Promise<LecturaFavorito | null> {
  const traduccion = traduccionPorCodigo(codigo);
  if (!traduccion) return null;
  if (
    favorito.tipo !== "biblia" ||
    !favorito.libro ||
    favorito.capitulo == null ||
    !favorito.tramos?.length
  ) {
    return null;
  }

  const versiculos = await getVersiculosPorTramos(
    db,
    favorito.libro,
    favorito.capitulo,
    favorito.tramos,
    traduccion.version,
  );

  return {
    versiculos,
    faltan:
      versiculos.length < contarVersiculosEsperados(favorito.tramos),
    traduccion,
  };
}
