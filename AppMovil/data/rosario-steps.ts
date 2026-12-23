/**
 * Generador de pasos del Santo Rosario. Puerto de `ui/oracion/RosarioSteps.kt` de la app
 * Android: misterios por día de semana (la regla de la RN original) con las excepciones del
 * tiempo litúrgico de Rosarium (MIT+Credo, © 2024 Krixec — ver
 * `THIRD_PARTY_LICENSES/Rosarium-LICENSE.txt`): el 25 de diciembre y los domingos de Adviento
 * se rezan Gozosos, y los domingos de Cuaresma (hasta el Domingo de Ramos), Dolorosos.
 * Además: selector manual de misterios, oraciones opcionales (Fátima, Salve y oración final)
 * e idioma de los textos (español o latín).
 *
 * Con todas las oraciones opcionales activas son 90 pasos, la misma secuencia de la RN
 * original. Los ids y el orden de los pasos no dependen del idioma: cambiar de idioma no
 * reinicia el rezo.
 */

import { esAdviento, esCuaresma, parsearFecha, type Fecha } from "@/utils/calendario-liturgico";
import {
  misteriosDe,
  textosDe,
  type IdiomaRosario,
  type SerieMisterios,
  type Step,
} from "./rosario-textos";

/** Id del último paso de un rezo guiado (rosario o coronilla); dispara el registro de la racha. */
export const PASO_COMPLETADO_ID = "completado";

/**
 * Selección manual de los misterios del rosario. Los valores 1–4 coinciden con los de
 * Rosarium (MIT, © 2024 Krixec) para no reinterpretar una preferencia ya guardada;
 * `0` (automático) deja la regla litúrgica por fecha.
 */
export const MISTERIO_AUTOMATICO = 0;
export const MISTERIO_GOZOSOS = 1;
export const MISTERIO_LUMINOSOS = 2;
export const MISTERIO_DOLOROSOS = 3;
export const MISTERIO_GLORIOSOS = 4;

export type ValorMisterioManual =
  | typeof MISTERIO_AUTOMATICO
  | typeof MISTERIO_GOZOSOS
  | typeof MISTERIO_LUMINOSOS
  | typeof MISTERIO_DOLOROSOS
  | typeof MISTERIO_GLORIOSOS;

export const MISTERIOS_MANUALES: { valor: ValorMisterioManual; etiqueta: string }[] = [
  { valor: MISTERIO_AUTOMATICO, etiqueta: "Auto" },
  { valor: MISTERIO_GOZOSOS, etiqueta: "Gozosos" },
  { valor: MISTERIO_LUMINOSOS, etiqueta: "Luminosos" },
  { valor: MISTERIO_DOLOROSOS, etiqueta: "Dolorosos" },
  { valor: MISTERIO_GLORIOSOS, etiqueta: "Gloriosos" },
];

/** Cae en automático ante un valor desconocido (una preferencia vieja o corrupta). */
export function misterioDesdeValor(valor: number | null | undefined): ValorMisterioManual {
  if (valor === MISTERIO_GOZOSOS) return MISTERIO_GOZOSOS;
  if (valor === MISTERIO_LUMINOSOS) return MISTERIO_LUMINOSOS;
  if (valor === MISTERIO_DOLOROSOS) return MISTERIO_DOLOROSOS;
  if (valor === MISTERIO_GLORIOSOS) return MISTERIO_GLORIOSOS;
  return MISTERIO_AUTOMATICO;
}

/**
 * Oraciones opcionales del rezo. Las tres vienen activas por defecto para conservar la
 * secuencia de 90 pasos de la RN; Rosarium (MIT, © 2024 Krixec) usa las mismas opciones
 * (claves `fatima`, `regina` —la Salve— y `final`) pero deja la oración final apagada.
 */
export interface OracionesRosario {
  fatima: boolean;
  salve: boolean;
  oracionFinal: boolean;
}

export const ORACIONES_ROSARIO_POR_DEFECTO: OracionesRosario = {
  fatima: true,
  salve: true,
  oracionFinal: true,
};

/** Oración que se puede incluir o quitar del rezo desde las píldoras de la hoja de ajustes. */
export type OracionOpcional = "fatima" | "salve" | "oracionFinal";

export const ORACIONES_OPCIONALES: { clave: OracionOpcional; etiqueta: string }[] = [
  { clave: "fatima", etiqueta: "Fátima" },
  { clave: "salve", etiqueta: "Salve" },
  { clave: "oracionFinal", etiqueta: "Oración final" },
];

/** Serie de misterios que fija la selección manual; `null` cuando es automática. */
function serieDeManual(manual: ValorMisterioManual): SerieMisterios | null {
  if (manual === MISTERIO_GOZOSOS) return "gozosos";
  if (manual === MISTERIO_LUMINOSOS) return "luminosos";
  if (manual === MISTERIO_DOLOROSOS) return "dolorosos";
  if (manual === MISTERIO_GLORIOSOS) return "gloriosos";
  return null;
}

/**
 * Serie de misterios que toca rezar según la fecha. Con `manual` distinto de automático
 * devuelve esa serie; si no, la asignación semanal es la de la RN (lunes y sábado Gozosos;
 * martes y viernes Dolorosos; domingo y miércoles Gloriosos; jueves Luminosos), con las
 * excepciones del tiempo litúrgico tomadas de Rosarium (MIT, © 2024 Krixec): el 25 de
 * diciembre y los domingos de Adviento se rezan Gozosos, y los domingos de Cuaresma
 * (hasta el Domingo de Ramos) se rezan Dolorosos.
 *
 * Devuelve la serie, no sus textos: el nombre y los misterios se toman del idioma del rezo.
 */
export function misteriosDelDia(
  fecha: Fecha,
  manual: ValorMisterioManual = MISTERIO_AUTOMATICO,
): SerieMisterios {
  const porManual = serieDeManual(manual);
  if (porManual) return porManual;

  const esNavidad = fecha.m === 12 && fecha.d === 25;
  if (esNavidad || (diaDeSemana(fecha) === 0 && esAdviento(fecha))) {
    return "gozosos";
  }
  if (diaDeSemana(fecha) === 0 && esCuaresma(fecha)) {
    return "dolorosos";
  }
  switch (diaDeSemana(fecha)) {
    case 1:
    case 6:
      return "gozosos";
    case 2:
    case 5:
      return "dolorosos";
    case 0:
    case 3:
      return "gloriosos";
    default:
      return "luminosos";
  }
}

function diaDeSemana(fecha: Fecha): number {
  return new Date(Date.UTC(fecha.y, fecha.m - 1, fecha.d, 12)).getUTCDay();
}

/**
 * Genera los pasos del Santo Rosario para `fechaIso` en el idioma dado: apertura (señal,
 * contrición, padrenuestro y tres avemarías), las cinco decenas con sus diez avemarías cada
 * una y el cierre (letanías, oración final, padrenuestro por el Santo Padre, salve y
 * jaculatoria), más el paso final de rezo completado.
 */
export function generarPasosRosario(
  fechaIso: string,
  manual: ValorMisterioManual = MISTERIO_AUTOMATICO,
  oraciones: OracionesRosario = ORACIONES_ROSARIO_POR_DEFECTO,
  idioma: IdiomaRosario = "es",
): Step[] {
  const fecha = parsearFecha(fechaIso);
  if (!fecha) return [];

  const textos = textosDe(idioma);
  const serie = misteriosDelDia(fecha, manual);
  const misterios = misteriosDe(textos, serie);
  const pasos: Step[] = [];

  pasos.push({ id: "senal", title: textos.tituloSenal, text: textos.senal });
  pasos.push({ id: "contricion", title: textos.tituloContricion, text: textos.contricion });
  pasos.push({
    id: "padrenuestro-inicial",
    title: textos.tituloPadrenuestro,
    text: textos.padrenuestro,
    subtitle: textos.intencionesDelSantoPadre,
  });
  for (let i = 1; i <= 3; i++) {
    pasos.push({
      id: `avemaria-inicial-${i}`,
      title: textos.tituloAvemaria(i),
      text: textos.avemaria,
    });
  }
  pasos.push({ id: "gloria-inicial", title: textos.tituloGloria, text: textos.gloria });

  for (let m = 0; m < 5; m++) {
    pasos.push({
      id: `misterio-${m}`,
      title: textos.tituloMisterio(m, serie),
      text: misterios[m],
      subtitle: textos.subtituloMisterio(m, serie),
      mysteryIndex: m,
    });
    pasos.push({
      id: `padrenuestro-${m}`,
      title: textos.tituloPadrenuestro,
      text: textos.padrenuestro,
      mysteryIndex: m,
    });
    for (let a = 1; a <= 10; a++) {
      pasos.push({
        id: `avemaria-${m}-${a}`,
        title: textos.tituloAvemaria(a),
        text: textos.avemaria,
        mysteryIndex: m,
        hailMaryIndex: a,
      });
    }
    pasos.push({
      id: `gloria-${m}`,
      title: textos.tituloGloria,
      text: textos.gloria,
      mysteryIndex: m,
    });
    if (oraciones.fatima) {
      pasos.push({
        id: `ohjesus-${m}`,
        title: textos.tituloOhJesus,
        text: textos.ohJesus,
        mysteryIndex: m,
      });
    }
    pasos.push({
      id: `mariamadre-${m}`,
      title: textos.tituloMariaMadre,
      text: textos.mariaMadre,
      mysteryIndex: m,
    });
  }

  pasos.push({ id: "letanias", title: textos.tituloLetanias, text: textos.letanias });
  if (oraciones.oracionFinal) {
    pasos.push({
      id: "oracion-final",
      title: textos.tituloOracionFinal,
      text: textos.oracionFinal,
    });
  }
  pasos.push({
    id: "padrenuestro-papa",
    title: textos.tituloPadrenuestro,
    text: textos.padrenuestroPapa,
    subtitle: textos.intencionesDelSantoPadre,
  });
  pasos.push({
    id: "avemaria-final",
    title: textos.tituloAvemariaFinal,
    text: textos.avemariaFinal,
  });
  pasos.push({
    id: "gloria-final",
    title: textos.tituloGloria,
    text: textos.gloriaFinal,
  });
  if (oraciones.salve) {
    pasos.push({ id: "salve", title: textos.tituloSalve, text: textos.salve });
  }
  pasos.push({
    id: "jaculatoria",
    title: textos.tituloJaculatoria,
    text: textos.jaculatoria,
  });
  pasos.push({
    id: PASO_COMPLETADO_ID,
    title: textos.tituloCompletado,
    text: textos.completado,
  });

  return pasos;
}
