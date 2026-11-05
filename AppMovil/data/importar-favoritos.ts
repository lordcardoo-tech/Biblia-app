import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SQLiteDatabase } from "expo-sqlite";
import seed from "@/assets/seed/favoritos_import.json";
import { normalizarLibro, normalizarTramos, type Tramo } from "@/constants/libros";
import { getVersiculosPorTramos } from "@/db/biblia";
import {
  addFavoritosBulk,
  buscarFavoritoExacto,
  formatearReferencia,
  getFavoritos,
  idFavoritoBiblico,
  type Favorito,
} from "@/data/favoritos";
import { textoPlano } from "@/data/lectura-favoritos";

export const FAVORITOS_IMPORTADOS_KEY = "favoritos_importados";

interface SemillaFavorito {
  libro: string;
  capitulo: number;
  tramos: number[][];
}

export interface ReporteImportacion {
  insertados: number;
  existentes: number;
  omitidosLibro: number;
  omitidosVersiculos: number;
  detalles: string[];
}

/**
 * Importa una sola vez los favoritos históricos (`assets/seed/…`).
 * Las referencias se guardan sin traducción; el texto se resuelve al leer.
 *
 * - Los libros se normalizan al nombre canónico del asset.
 * - Cada tramo se valida contra BPD: si falta algún versículo, se omite.
 * - Los favoritos que ya existen (por libro/capítulo/tramos) no se duplican.
 */
export async function importarFavoritosSemilla(
  db: SQLiteDatabase,
  opciones: { force?: boolean } = {},
): Promise<ReporteImportacion | null> {
  if (!opciones.force) {
    const hecho = await AsyncStorage.getItem(FAVORITOS_IMPORTADOS_KEY);
    if (hecho === "true") return null;
  }

  const semilla = seed as SemillaFavorito[];
  const existentes = await getFavoritos();
  const nuevos: Favorito[] = [];

  const reporte: ReporteImportacion = {
    insertados: 0,
    existentes: 0,
    omitidosLibro: 0,
    omitidosVersiculos: 0,
    detalles: [],
  };

  for (const [indice, item] of semilla.entries()) {
    const libro = normalizarLibro(item.libro);
    if (!libro) {
      reporte.omitidosLibro++;
      reporte.detalles.push(`Libro desconocido: ${item.libro}`);
      continue;
    }

    const tramos = normalizarTramos(
      (item.tramos ?? [])
        .filter((t) => Array.isArray(t) && t.length === 2)
        .map(([inicio, fin]) => [Number(inicio), Number(fin)] as Tramo)
        .filter(
          ([inicio, fin]) =>
            Number.isInteger(inicio) &&
            Number.isInteger(fin) &&
            inicio >= 1 &&
            fin >= inicio,
        ),
    );

    if (tramos.length === 0) {
      reporte.omitidosVersiculos++;
      reporte.detalles.push(
        `Tramos inválidos: ${item.libro} ${item.capitulo}`,
      );
      continue;
    }

    const esperados = tramos.reduce(
      (total, [inicio, fin]) => total + (fin - inicio + 1),
      0,
    );
    const versiculos = await getVersiculosPorTramos(
      db,
      libro,
      item.capitulo,
      tramos,
      "pueblo",
    );

    if (versiculos.length !== esperados) {
      reporte.omitidosVersiculos++;
      reporte.detalles.push(
        `Faltan versículos: ${formatearReferencia(libro, item.capitulo, tramos)} ` +
          `(${versiculos.length}/${esperados})`,
      );
      continue;
    }

    if (
      buscarFavoritoExacto(
        [...existentes, ...nuevos],
        libro,
        item.capitulo,
        tramos,
      )
    ) {
      reporte.existentes++;
      continue;
    }

    nuevos.push({
      id: idFavoritoBiblico(libro, item.capitulo, tramos),
      tipo: "biblia",
      referencia: formatearReferencia(libro, item.capitulo, tramos),
      preview: textoPlano(versiculos).slice(0, 160),
      timestamp: Date.now() - indice,
      color: "#C9A84C",
      libro,
      capitulo: item.capitulo,
      tramos,
    });
  }

  reporte.insertados = await addFavoritosBulk(nuevos);
  await AsyncStorage.setItem(FAVORITOS_IMPORTADOS_KEY, "true");
  return reporte;
}
