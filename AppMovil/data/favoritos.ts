import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  normalizarLibro,
  parseReferencia,
  type Tramo,
} from "@/constants/libros";

const STORAGE_KEY = "favoritos";

export type { Tramo };

export interface Favorito {
  id: string;
  tipo: "biblia" | "cic" | "evangelio" | "youcat";
  referencia: string;
  preview: string;
  timestamp: number;
  notas?: string;
  tags?: string[];
  color?: string;
  /** Solo para tipo "biblia": libro canónico del favorito. */
  libro?: string;
  /** Solo para tipo "biblia": capítulo de los tramos. */
  capitulo?: number;
  /** Solo para tipo "biblia": 1..N tramos de versículos, ambos extremos incluidos. */
  tramos?: Tramo[];
}

/** Agrupa números sueltos en tramos consecutivos: [18,19,20,22] → [[18,20],[22,22]]. */
export function agruparConsecutivos(numeros: number[]): Tramo[] {
  const orden = [...new Set(numeros)].sort((a, b) => a - b);
  const resultado: Tramo[] = [];

  for (const n of orden) {
    const ultimo = resultado[resultado.length - 1];
    if (ultimo && n === ultimo[1] + 1) ultimo[1] = n;
    else resultado.push([n, n]);
  }

  return resultado;
}

/** "Lucas 20:20-21, 23-26" / "Romanos 8:6". */
export function formatearReferencia(
  libro: string,
  capitulo: number,
  tramos: Tramo[],
): string {
  const partes = tramos.map(([inicio, fin]) =>
    inicio === fin ? String(inicio) : `${inicio}-${fin}`,
  );
  return `${libro} ${capitulo}:${partes.join(", ")}`;
}

function slugLibro(libro: string): string {
  return libro
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Id estable y agnóstico de traducción para un favorito bíblico. */
export function idFavoritoBiblico(
  libro: string,
  capitulo: number,
  tramos: Tramo[],
): string {
  const claveTramos = tramos
    .map(([inicio, fin]) => (inicio === fin ? `${inicio}` : `${inicio}-${fin}`))
    .join("_");
  return `biblia-${slugLibro(libro)}-${capitulo}-${claveTramos}`;
}

export function mismosTramos(a: Tramo[], b: Tramo[]): boolean {
  return (
    a.length === b.length &&
    a.every((tramo, i) => tramo[0] === b[i][0] && tramo[1] === b[i][1])
  );
}

export function buscarFavoritoExacto(
  favs: Favorito[],
  libro: string,
  capitulo: number,
  tramos: Tramo[],
): Favorito | undefined {
  return favs.find(
    (f) =>
      f.tipo === "biblia" &&
      f.libro === libro &&
      f.capitulo === capitulo &&
      f.tramos?.length &&
      mismosTramos(f.tramos, tramos),
  );
}

export function favoritoQueCubre(
  favs: Favorito[],
  libro: string,
  capitulo: number,
  versiculo: number,
): Favorito | undefined {
  return favs.find(
    (f) =>
      f.tipo === "biblia" &&
      f.libro === libro &&
      f.capitulo === capitulo &&
      f.tramos?.some(([inicio, fin]) => versiculo >= inicio && versiculo <= fin),
  );
}

/**
 * Completa libro/capítulo/tramos de un favorito viejo a partir de su
 * `referencia` ("Juan 3:16"). Devuelve true si lo modificó.
 */
function backfillFavorito(f: Favorito): boolean {
  if (f.tipo !== "biblia") return false;
  if (f.libro && f.capitulo != null && f.tramos?.length) return false;

  const ref = parseReferencia(f.referencia);
  if (!ref) return false;

  f.libro = ref.libro;
  f.capitulo = ref.capitulo;
  f.tramos = ref.tramos;
  f.referencia = formatearReferencia(ref.libro, ref.capitulo, ref.tramos);
  return true;
}

async function escribirFavoritos(favs: Favorito[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(favs));
}

export async function getFavoritos(): Promise<Favorito[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const favs: Favorito[] = raw ? JSON.parse(raw) : [];
    let changed = false;

    for (const f of favs) {
      // Migración v1: claves sin versión (`biblia-{id}`) → Pueblo de Dios.
      if (f.tipo === "biblia" && /^biblia-\d+$/.test(f.id)) {
        f.id = `biblia-pueblo-${f.id.replace(/^biblia-/, "")}`;
        changed = true;
      }
      if (backfillFavorito(f)) changed = true;
    }

    if (changed) await escribirFavoritos(favs);
    return favs;
  } catch {
    return [];
  }
}

export async function addFavorito(f: Favorito): Promise<void> {
  try {
    const favs = await getFavoritos();
    if (favs.some((x) => x.id === f.id)) return;
    const nuevo = { ...f };
    backfillFavorito(nuevo);
    favs.unshift(nuevo);
    await escribirFavoritos(favs);
  } catch (e: unknown) {
    console.warn("[fav] add error:", e instanceof Error ? e.message : e);
  }
}

/** Inserta varios favoritos al principio, sin duplicar ids. Devuelve cuántos entraron. */
export async function addFavoritosBulk(nuevos: Favorito[]): Promise<number> {
  if (nuevos.length === 0) return 0;
  const favs = await getFavoritos();
  const ids = new Set(favs.map((f) => f.id));
  const agregados = nuevos.filter((f) => !ids.has(f.id));
  if (agregados.length === 0) return 0;
  await escribirFavoritos([...agregados, ...favs]);
  return agregados.length;
}

export interface EntradaFavoritoBiblico {
  libro: string;
  capitulo: number;
  versiculos: number[];
  preview: string;
  color?: string;
}

/**
 * Guarda (o actualiza, si ya existe el mismo conjunto de tramos) un favorito
 * bíblico multi-versículo. No guarda traducción: solo la referencia.
 */
export async function guardarFavoritoBiblico(
  entrada: EntradaFavoritoBiblico,
): Promise<Favorito | null> {
  const libro = normalizarLibro(entrada.libro) ?? entrada.libro;
  const tramos = agruparConsecutivos(entrada.versiculos);
  if (tramos.length === 0) return null;

  const favs = await getFavoritos();
  const existente = buscarFavoritoExacto(
    favs,
    libro,
    entrada.capitulo,
    tramos,
  );

  if (existente) {
    const actualizado: Favorito = {
      ...existente,
      libro,
      capitulo: entrada.capitulo,
      tramos,
      referencia: formatearReferencia(libro, entrada.capitulo, tramos),
      preview: entrada.preview || existente.preview,
      color: entrada.color ?? existente.color,
    };
    const idx = favs.findIndex((f) => f.id === existente.id);
    favs[idx] = actualizado;
    await escribirFavoritos(favs);
    return actualizado;
  }

  const nuevo: Favorito = {
    id: idFavoritoBiblico(libro, entrada.capitulo, tramos),
    tipo: "biblia",
    referencia: formatearReferencia(libro, entrada.capitulo, tramos),
    preview: entrada.preview,
    timestamp: Date.now(),
    color: entrada.color,
    libro,
    capitulo: entrada.capitulo,
    tramos,
  };

  favs.unshift(nuevo);
  await escribirFavoritos(favs);
  return nuevo;
}

export async function removeFavorito(id: string): Promise<void> {
  try {
    const favs = await getFavoritos();
    await escribirFavoritos(favs.filter((x) => x.id !== id));
  } catch (e: unknown) {
    console.warn("[fav] remove error:", e instanceof Error ? e.message : e);
  }
}

export async function isFavorito(id: string): Promise<boolean> {
  try {
    const favs = await getFavoritos();
    return favs.some((x) => x.id === id);
  } catch {
    return false;
  }
}

export async function updateFavorito(
  id: string,
  changes: Partial<Pick<Favorito, "notas" | "tags" | "color">>,
): Promise<void> {
  try {
    const favs = await getFavoritos();
    const idx = favs.findIndex((x) => x.id === id);
    if (idx === -1) return;
    favs[idx] = { ...favs[idx], ...changes };
    await escribirFavoritos(favs);
  } catch (e: unknown) {
    console.warn("[fav] update error:", e instanceof Error ? e.message : e);
  }
}
