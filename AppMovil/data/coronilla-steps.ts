/**
 * Textos y pasos de la Coronilla de la Divina Misericordia. Puerto de
 * `ui/oracion/CoronillaSteps.kt` de la app Android: los textos propios (`TextosCoronilla`)
 * heredados tal cual de la RN original, y la señal de la cruz, el
 * padrenuestro y el avemaría compartidos con el rosario (`textosDe("es")`). El rezo usa el
 * mismo runner que el rosario (`components/rezo-guiado.tsx`).
 */

import { PASO_COMPLETADO_ID } from "./rosario-steps";
import { textosDe, type Step } from "./rosario-textos";

/** Textos propios de la coronilla. */
export const TEXTOS_CORONILLA = {
  credo: `Creo en Dios, Padre todopoderoso,
Creador del cielo y de la tierra.

Creo en Jesucristo, su único Hijo, nuestro Señor,
que fue concebido por obra y gracia del Espíritu Santo,
nació de Santa María Virgen,
padeció bajo el poder de Poncio Pilato,
fue crucificado, muerto y sepultado,
descendió a los infiernos,
al tercer día resucitó de entre los muertos,
subió al cielo y está sentado a la derecha de Dios, Padre todopoderoso.
Desde allí ha de venir a juzgar a vivos y muertos.

Creo en el Espíritu Santo,
la santa Iglesia católica,
la comunión de los santos,
el perdón de los pecados,
la resurrección de la carne
y la vida eterna.
Amén.`,
  padreEterno: `Padre Eterno,
Te ofrezco
el Cuerpo, la Sangre,
el Alma y la Divinidad
de Tu amadísimo Hijo,
Nuestro Señor Jesucristo,
como propiciación
de nuestros pecados
y los del mundo entero.`,
  porPasion: `Por Su dolorosa Pasión,
ten misericordia de nosotros
y del mundo entero.`,
  santoDios: `Santo Dios,
Santo Fuerte,
Santo Inmortal,
ten misericordia de nosotros
y del mundo entero.`,
  oracionFinal: `Oh Dios Eterno, en quien la misericordia es infinita
y el tesoro de compasión inagotable,
vuelve a nosotros Tu mirada bondadosa
y aumenta Tu misericordia en nosotros,
para que en momentos difíciles
no nos desesperemos ni nos desalentemos,
sino que, con gran confianza,
nos sometamos a Tu santa voluntad,
que es el Amor y la Misericordia mismos.
Amén.`,
  completado: `Has completado la Coronilla
de la Divina Misericordia.

Jesús, en Ti confío.`,
};

/** Decenas de la coronilla y cuentas por decena. */
export const DECENAS_CORONILLA = 5;

/**
 * Pasos de la Coronilla de la Divina Misericordia, en el mismo orden e ids que la RN
 * original: apertura (señal, padrenuestro, avemaría y credo), cinco decenas de
 * «Padre Eterno» más diez «Por Su dolorosa Pasión», tres «Santo Dios», oración final y
 * el paso de completado. 64 pasos en total.
 */
export function generarPasosCoronilla(): Step[] {
  const comunes = textosDe("es");
  const pasos: Step[] = [];

  pasos.push({ id: "senal", title: comunes.tituloSenal, text: comunes.senal });
  pasos.push({ id: "padrenuestro-inicial", title: "Padre Nuestro", text: comunes.padrenuestro });
  pasos.push({ id: "avemaria-inicial", title: "Ave María", text: comunes.avemaria });
  pasos.push({ id: "credo", title: "Credo", text: TEXTOS_CORONILLA.credo });

  for (let d = 0; d < DECENAS_CORONILLA; d++) {
    pasos.push({
      id: `padre-eterno-${d}`,
      title: "Padre Eterno",
      text: TEXTOS_CORONILLA.padreEterno,
      subtitle: `Decena ${d + 1} de ${DECENAS_CORONILLA} · Coronilla`,
      mysteryIndex: d,
    });
    for (let p = 1; p <= 10; p++) {
      pasos.push({
        id: `por-pasion-${d}-${p}`,
        title: `${p}.ª Por Su dolorosa Pasión`,
        text: TEXTOS_CORONILLA.porPasion,
        mysteryIndex: d,
        hailMaryIndex: p,
      });
    }
  }

  for (let i = 1; i <= 3; i++) {
    pasos.push({ id: `santo-dios-${i}`, title: `Santo Dios (${i})`, text: TEXTOS_CORONILLA.santoDios });
  }

  pasos.push({ id: "oracion-final", title: "Oración Final", text: TEXTOS_CORONILLA.oracionFinal });
  pasos.push({
    id: PASO_COMPLETADO_ID,
    title: "Coronilla completada",
    text: TEXTOS_CORONILLA.completado,
  });

  return pasos;
}
