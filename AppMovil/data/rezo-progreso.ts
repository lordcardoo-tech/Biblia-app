/**
 * Progreso y rachas de los rezos guiados (rosario y coronilla) en AsyncStorage. Puerto de
 * las claves que ya usaba la RN, con el comportamiento del port Android
 * (`StreaksPreferencesRepository`): el progreso se guarda en cada avance y solo se reanuda
 * si es del mismo día; al completar se registra la racha una sola vez por corrida
 * (mismo día conserva el conteo, ayer suma 1, resto 1) y el progreso se descarta.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

/** Progreso a medias de un rezo: fecha ISO del día y número de paso. */
export interface ProgresoRezo {
  fechaIso: string;
  paso: number;
}

function claveFecha(claveBase: string): string {
  return `${claveBase}_saved_date`;
}

function clavePaso(claveBase: string): string {
  return `${claveBase}_saved_step`;
}

/** Guarda el paso actual del rezo; se llama en cada avance mientras no esté completado. */
export async function guardarProgresoRezo(claveBase: string, fechaIso: string, paso: number): Promise<void> {
  try {
    await AsyncStorage.setItem(claveFecha(claveBase), fechaIso);
    await AsyncStorage.setItem(clavePaso(claveBase), String(paso));
  } catch (e: unknown) {
    console.warn("[rezo] progreso no guardado:", e instanceof Error ? e.message : e);
  }
}

/** Descarta el progreso a medias (al completar, o al cambiar una opción que regenera los pasos). */
export async function limpiarProgresoRezo(claveBase: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(clavePaso(claveBase));
    await AsyncStorage.removeItem(claveFecha(claveBase));
  } catch (e: unknown) {
    console.warn("[rezo] progreso no descartado:", e instanceof Error ? e.message : e);
  }
}

/** Progreso a medias guardado, o null si no hay (o no se puede leer). */
export async function leerProgresoRezo(claveBase: string): Promise<ProgresoRezo | null> {
  try {
    const [fechaIso, paso] = await Promise.all([
      AsyncStorage.getItem(claveFecha(claveBase)),
      AsyncStorage.getItem(clavePaso(claveBase)),
    ]);
    if (!fechaIso || !paso) return null;
    return { fechaIso, paso: parseInt(paso, 10) };
  } catch (e: unknown) {
    console.warn("[rezo] progreso no leído:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Clave del conteo de racha que la RN ya usa: `racha_rosario_ultima` → `racha_rosario_count`. */
function claveConteo(claveBase: string): string {
  return claveBase.replace("_ultima", "_count");
}

/** Clave del total histórico: `stats_rosario_total` / `stats_coronilla_total`. */
function claveTotal(claveBase: string): string {
  const nombre = claveBase.includes("rosario") ? "rosario" : "coronilla";
  return `stats_${nombre}_total`;
}

/**
 * Marca el rezo como completado y actualiza racha y estadísticas. La racha sigue la regla
 * de la RN (`calcularRacha`): mismo día conserva el conteo, ayer suma 1, resto 1. La fecha
 * es la de la sesión (el día en que se rezó), no la de un efecto diferido.
 */
export async function registrarRezoCompletado(claveBase: string, fechaIso: string): Promise<void> {
  try {
    const countKey = claveConteo(claveBase);
    const statsKey = claveTotal(claveBase);

    const ultimaFecha = await AsyncStorage.getItem(claveBase);
    const ultima = ultimaFecha ? new Date(`${ultimaFecha}T00:00:00`) : null;
    const hoy = new Date(`${fechaIso}T00:00:00`);
    const dias = ultima
      ? Math.floor((hoy.getTime() - ultima.getTime()) / (1000 * 60 * 60 * 24))
      : -1;

    let racha = 1;
    if (dias === 0 || dias === 1) {
      const previo = await AsyncStorage.getItem(countKey);
      racha = (parseInt(previo || "1", 10) || 1) + (dias === 1 ? 1 : 0);
    }

    await AsyncStorage.setItem(claveBase, fechaIso);
    await AsyncStorage.setItem(countKey, String(racha));

    const statsVal = await AsyncStorage.getItem(statsKey);
    await AsyncStorage.setItem(statsKey, String((parseInt(statsVal || "0", 10) || 0) + 1));

    await limpiarProgresoRezo(claveBase);
  } catch (e: unknown) {
    console.warn("[rezo] rezo no registrado:", e instanceof Error ? e.message : e);
  }
}
