/**
 * Velocidad del avance automático de un rezo guiado. Puerto de
 * `ui/oracion/RosarioAutoavance.kt` de la app Android. Los valores 0–3 se guardan en
 * AsyncStorage para conservar la elección entre sesiones (claves `rosario_autoavance` y
 * `coronilla_autoavance`, independientes entre sí).
 */

/** Un paso del rezo guiado, con el texto del que se deduce la duración. */
import type { Step } from "./rosario-textos";

export const AUTOAVANCE_APAGADO = 0;
export const AUTOAVANCE_LENTO = 1;
export const AUTOAVANCE_NORMAL = 2;
export const AUTOAVANCE_RAPIDO = 3;

export type ValorAutoavance =
  | typeof AUTOAVANCE_APAGADO
  | typeof AUTOAVANCE_LENTO
  | typeof AUTOAVANCE_NORMAL
  | typeof AUTOAVANCE_RAPIDO;

export const AUTOAVANCES: { valor: ValorAutoavance; etiqueta: string; factor: number }[] = [
  { valor: AUTOAVANCE_APAGADO, etiqueta: "Off", factor: 1.0 },
  { valor: AUTOAVANCE_LENTO, etiqueta: "Lento", factor: 1.5 },
  { valor: AUTOAVANCE_NORMAL, etiqueta: "Normal", factor: 1.0 },
  { valor: AUTOAVANCE_RAPIDO, etiqueta: "Rápido", factor: 0.7 },
];

/** Cae en apagado ante un valor desconocido (una preferencia vieja o corrupta). */
export function autoavanceDesdeValor(valor: number | null | undefined): ValorAutoavance {
  if (valor === AUTOAVANCE_LENTO) return AUTOAVANCE_LENTO;
  if (valor === AUTOAVANCE_NORMAL) return AUTOAVANCE_NORMAL;
  if (valor === AUTOAVANCE_RAPIDO) return AUTOAVANCE_RAPIDO;
  return AUTOAVANCE_APAGADO;
}

/** Ritmo de rezo pausado, en palabras por segundo, más una pausa fija entre pasos. */
const PALABRAS_POR_SEGUNDO = 1.8;
const SEGUNDOS_DE_TRANSICION = 3.0;

/**
 * Duración de un paso según la longitud de su texto, no una tabla fija: las letanías duran
 * más que un Gloria y cualquier oración nueva queda cubierta. Lento alarga un 50 % y Rápido
 * acorta un 30 %. No se copian los tiempos medidos de Rosarium (MIT, © 2024 Krixec), que
 * responden a otro idioma y a otro ritmo.
 */
export function duracionPasoSegundos(paso: Step, velocidad: ValorAutoavance): number {
  if (velocidad === AUTOAVANCE_APAGADO) return 0;

  const palabras = paso.text.trim().split(/\s+/).filter(Boolean).length;
  const factor = AUTOAVANCES.find((a) => a.valor === velocidad)?.factor ?? 1.0;
  const segundos = (SEGUNDOS_DE_TRANSICION + palabras / PALABRAS_POR_SEGUNDO) * factor;
  return Math.max(5, Math.min(240, Math.round(segundos)));
}
