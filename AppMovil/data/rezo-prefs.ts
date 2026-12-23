/**
 * Preferencias de los rezos guiados en AsyncStorage, con las mismas claves y valores que
 * DataStore en la app Android (`UserPreferencesRepository`):
 * - `rosario_misterio_manual`: misterio fijo (0 automático, 1 Gozosos, 2 Luminosos,
 *   3 Dolorosos, 4 Gloriosos; mismos valores que Rosarium), defecto 0.
 * - `rosario_fatima`, `rosario_salve`, `rosario_oracion_final`: oraciones opcionales,
 *   todas activas por defecto.
 * - `rosario_autoavance`: velocidad del avance automático (0 apagado, 1 lento, 2 normal,
 *   3 rápido), defecto 0.
 * - `rosario_idioma`: idioma de los textos (`es` / `la`), defecto `es`.
 * - `coronilla_autoavance`: velocidad del avance de la coronilla, independiente, defecto 0.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  autoavanceDesdeValor,
  type ValorAutoavance,
} from "./rosario-autoavance";
import {
  idiomaDesdeClave,
  type IdiomaRosario,
} from "./rosario-textos";
import {
  misterioDesdeValor,
  MISTERIO_AUTOMATICO,
  type ValorMisterioManual,
} from "./rosario-steps";

const CLAVES = {
  misterioManual: "rosario_misterio_manual",
  fatima: "rosario_fatima",
  salve: "rosario_salve",
  oracionFinal: "rosario_oracion_final",
  autoavanceRosario: "rosario_autoavance",
  idioma: "rosario_idioma",
  autoavanceCoronilla: "coronilla_autoavance",
} as const;

/** Preferencias del rosario, tal como las consume la pantalla al arrancar. */
export interface PrefsRosario {
  misterioManual: ValorMisterioManual;
  oraciones: { fatima: boolean; salve: boolean; oracionFinal: boolean };
  autoavance: ValorAutoavance;
  idioma: IdiomaRosario;
}

async function numero(clave: string): Promise<number | null> {
  const v = await AsyncStorage.getItem(clave);
  if (v === null) return null;
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? null : n;
}

async function booleano(clave: string, porDefecto: boolean): Promise<boolean> {
  const v = await AsyncStorage.getItem(clave);
  if (v === null) return porDefecto;
  return v === "true";
}

/** Lee todas las preferencias del rosario; cada una cae en su valor por defecto. */
export async function leerPrefsRosario(): Promise<PrefsRosario> {
  try {
    const [misterio, fatima, salve, oracionFinal, autoavance, idioma] = await Promise.all([
      numero(CLAVES.misterioManual),
      booleano(CLAVES.fatima, true),
      booleano(CLAVES.salve, true),
      booleano(CLAVES.oracionFinal, true),
      numero(CLAVES.autoavanceRosario),
      AsyncStorage.getItem(CLAVES.idioma),
    ]);
    return {
      misterioManual: misterioDesdeValor(misterio ?? MISTERIO_AUTOMATICO),
      oraciones: { fatima, salve, oracionFinal },
      autoavance: autoavanceDesdeValor(autoavance),
      idioma: idiomaDesdeClave(idioma),
    };
  } catch (e: unknown) {
    console.warn("[rezo] preferencias no leídas:", e instanceof Error ? e.message : e);
    return {
      misterioManual: MISTERIO_AUTOMATICO,
      oraciones: { fatima: true, salve: true, oracionFinal: true },
      autoavance: autoavanceDesdeValor(null),
      idioma: idiomaDesdeClave(null),
    };
  }
}

export function guardarMisterioManual(valor: ValorMisterioManual): void {
  AsyncStorage.setItem(CLAVES.misterioManual, String(valor)).catch(() => {});
}

export function guardarOracionOpcional(clave: "fatima" | "salve" | "oracionFinal", incluida: boolean): void {
  AsyncStorage.setItem(CLAVES[clave], incluida ? "true" : "false").catch(() => {});
}

export function guardarAutoavanceRosario(valor: ValorAutoavance): void {
  AsyncStorage.setItem(CLAVES.autoavanceRosario, String(valor)).catch(() => {});
}

export function guardarIdiomaRosario(idioma: IdiomaRosario): void {
  AsyncStorage.setItem(CLAVES.idioma, idioma).catch(() => {});
}

export async function leerAutoavanceCoronilla(): Promise<ValorAutoavance> {
  try {
    return autoavanceDesdeValor(await numero(CLAVES.autoavanceCoronilla));
  } catch {
    return autoavanceDesdeValor(null);
  }
}

export function guardarAutoavanceCoronilla(valor: ValorAutoavance): void {
  AsyncStorage.setItem(CLAVES.autoavanceCoronilla, String(valor)).catch(() => {});
}
