/**
 * Progreso de las novenas (días rezados por novena) en AsyncStorage. Puerto del
 * `NovenasProgresoRepository` del port Android: un objeto JSON bajo `novenas_progreso` con
 * los días rezados de cada novena; la novena se abre en el primer día sin rezar y el progreso
 * se puede reiniciar cuando la novena ya está completa.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

const CLAVE = "novenas_progreso";

/** Días rezados por novena: id → [1..9]. */
export type ProgresoNovenas = Record<string, number[]>;

async function leerTodo(): Promise<ProgresoNovenas> {
  try {
    const crudo = await AsyncStorage.getItem(CLAVE);
    if (!crudo) return {};
    const parseado: unknown = JSON.parse(crudo);
    if (!parseado || typeof parseado !== "object" || Array.isArray(parseado)) return {};
    return parseado as ProgresoNovenas;
  } catch (e: unknown) {
    console.warn("[novenas] progreso no leído:", e instanceof Error ? e.message : e);
    return {};
  }
}

async function escribirTodo(progreso: ProgresoNovenas): Promise<void> {
  try {
    await AsyncStorage.setItem(CLAVE, JSON.stringify(progreso));
  } catch (e: unknown) {
    console.warn("[novenas] progreso no guardado:", e instanceof Error ? e.message : e);
  }
}

export async function leerProgresoNovenas(): Promise<ProgresoNovenas> {
  return leerTodo();
}

/** Días rezados de una novena; [] si no empezó. */
export async function leerDiasRezados(id: number): Promise<number[]> {
  return (await leerTodo())[String(id)] ?? [];
}

/** Marca o desmarca un día de la novena. */
export async function marcarDiaNovena(id: number, dia: number, rezado: boolean): Promise<void> {
  const progreso = await leerTodo();
  const dias = new Set(progreso[String(id)] ?? []);
  if (rezado) dias.add(dia);
  else dias.delete(dia);
  progreso[String(id)] = [...dias].sort((a, b) => a - b);
  await escribirTodo(progreso);
}

/** Borra el progreso completo de una novena. */
export async function reiniciarNovena(id: number): Promise<void> {
  const progreso = await leerTodo();
  delete progreso[String(id)];
  await escribirTodo(progreso);
}
