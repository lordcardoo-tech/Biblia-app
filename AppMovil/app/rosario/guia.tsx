/**
 * Pantalla del Santo Rosario: el rezo guiado con los ajustes completos. Puerto del
 * `RosarioViewModel` de la app Android: al entrar restaura el paso guardado del día,
 * persiste cada avance y registra racha + total al completar (una sola vez por corrida).
 *
 * Los misterios siguen la regla litúrgica (o la selección manual), las oraciones opcionales
 * se incluyen o quitan desde la hoja de ajustes —lo que regenera los pasos y descarta el
 * progreso del día—, el avance automático pasa solo al siguiente paso y el idioma cambia
 * los textos conservando el paso actual.
 */

import AjustesRezoSheet from "@/components/ajustes-rezo-sheet";
import RezoGuiado from "@/components/rezo-guiado";
import {
  type ValorAutoavance,
} from "@/data/rosario-autoavance";
import {
  limpiarProgresoRezo,
  leerProgresoRezo,
  guardarProgresoRezo,
  registrarRezoCompletado,
} from "@/data/rezo-progreso";
import {
  guardarAutoavanceRosario,
  guardarIdiomaRosario,
  guardarMisterioManual,
  guardarOracionOpcional,
  leerPrefsRosario,
} from "@/data/rezo-prefs";
import {
  generarPasosRosario,
  PASO_COMPLETADO_ID,
  type OracionOpcional,
  type OracionesRosario,
  type ValorMisterioManual,
} from "@/data/rosario-steps";
import type { IdiomaRosario, Step } from "@/data/rosario-textos";
import { hoy } from "@/utils/date";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { C } from "@/constants/theme";

/** Claves de racha y progreso que la RN ya usa. */
const CLAVE = "racha_rosario_ultima";

/** Estado del rezo interactivo del rosario (RosarioUiState del port Android). */
interface EstadoRosario {
  fecha: string;
  pasos: Step[];
  pasoIndex: number;
  completado: boolean;
  misterioManual: ValorMisterioManual;
  oraciones: OracionesRosario;
  autoavance: ValorAutoavance;
  idioma: IdiomaRosario;
}

export default function RosarioGuiaScreen() {
  const [estado, setEstado] = useState<EstadoRosario | null>(null);

  // Al entrar: preferencias, pasos del día y reanudación del rezo a medias. El progreso se
  // borra al completar, así que solo se reanuda cuando quedó un rezo sin terminar.
  useEffect(() => {
    (async () => {
      const [prefs, progreso] = await Promise.all([leerPrefsRosario(), leerProgresoRezo(CLAVE)]);
      const fecha = hoy();
      const pasos = generarPasosRosario(fecha, prefs.misterioManual, prefs.oraciones, prefs.idioma);
      const total = pasos.length;
      let pasoIndex = 0;
      if (progreso && progreso.fechaIso === fecha && progreso.paso > 0 && progreso.paso < total) {
        pasoIndex = progreso.paso;
      }
      setEstado({
        fecha,
        pasos,
        pasoIndex,
        completado: false,
        misterioManual: prefs.misterioManual,
        oraciones: prefs.oraciones,
        autoavance: prefs.autoavance,
        idioma: prefs.idioma,
      });
    })();
  }, []);

  if (!estado) {
    return (
      <View style={s.cargando}>
        <ActivityIndicator size="large" color={C.gold} />
      </View>
    );
  }

  const moverA = (destino: number) => {
    const d = Math.max(0, Math.min(destino, estado.pasos.length - 1));
    if (d === estado.pasoIndex) return;
    setEstado({ ...estado, pasoIndex: d });
    // Después de completar se deja de guardar: evita reanudar un rezo ya terminado.
    if (!estado.completado) void guardarProgresoRezo(CLAVE, estado.fecha, d);
  };

  const siguiente = () => moverA(estado.pasoIndex + 1);
  const anterior = () => moverA(estado.pasoIndex - 1);

  /** Marca el rezo como completado y actualiza racha/estadísticas. Es idempotente dentro
   * de la misma corrida: volver a rezar con "Rezar de nuevo" no cuenta dos veces. */
  const marcarCompletado = () => {
    if (estado.completado) return;
    const paso = estado.pasos[estado.pasoIndex];
    if (!paso || paso.id !== PASO_COMPLETADO_ID) return;
    setEstado({ ...estado, completado: true });
    void registrarRezoCompletado(CLAVE, estado.fecha);
  };

  /** "Rezar de nuevo" del footer final: vuelve al inicio sin reiniciar la racha. */
  const rezarDeNuevo = () => {
    setEstado({ ...estado, pasoIndex: 0 });
  };

  /** Cambia los misterios del rezo (o vuelve a la regla litúrgica). Los pasos se regeneran
   * y el rezo vuelve al inicio: el índice guardado del día corresponde a otra lista. */
  const setMisterioManual = (misterio: ValorMisterioManual) => {
    if (misterio === estado.misterioManual) return;
    const pasos = generarPasosRosario(estado.fecha, misterio, estado.oraciones, estado.idioma);
    setEstado({ ...estado, misterioManual: misterio, pasos, pasoIndex: 0 });
    void (async () => {
      // El borrado va primero: el progreso del día ya quedó descartado cuando la
      // preferencia nueva esté disponible (próximas sesiones).
      await limpiarProgresoRezo(CLAVE);
      guardarMisterioManual(misterio);
    })();
  };

  /** Incluye o quita una oración opcional: la lista de pasos cambia de longitud, así que se
   * regenera y el rezo vuelve al inicio. El progreso a medias se descarta sin tocar la
   * racha ni el total. */
  const setOracionOpcional = (opcion: OracionOpcional, incluida: boolean) => {
    if (estado.oraciones[opcion] === incluida) return;
    const oraciones: OracionesRosario = { ...estado.oraciones, [opcion]: incluida };
    const pasos = generarPasosRosario(estado.fecha, estado.misterioManual, oraciones, estado.idioma);
    setEstado({ ...estado, oraciones, pasos, pasoIndex: 0 });
    void (async () => {
      await limpiarProgresoRezo(CLAVE);
      guardarOracionOpcional(opcion, incluida);
    })();
  };

  /** Cambia la velocidad del avance automático (o lo apaga). No toca los pasos ni el
   * progreso; se recuerda entre sesiones. */
  const setAutoavance = (velocidad: ValorAutoavance) => {
    if (velocidad === estado.autoavance) return;
    setEstado({ ...estado, autoavance: velocidad });
    guardarAutoavanceRosario(velocidad);
  };

  /** Cambia el idioma del rezo (español o latín). Los ids y el orden de los pasos son los
   * mismos en todos los idiomas: se regeneran los textos conservando el paso actual y el
   * progreso guardado del día. */
  const setIdioma = (idioma: IdiomaRosario) => {
    if (idioma === estado.idioma) return;
    const pasos = generarPasosRosario(estado.fecha, estado.misterioManual, estado.oraciones, idioma);
    setEstado({ ...estado, idioma, pasos });
    guardarIdiomaRosario(idioma);
  };

  return (
    <RezoGuiado
      titulo="Santo Rosario"
      pasos={estado.pasos}
      pasoIndex={estado.pasoIndex}
      autoavance={estado.autoavance}
      onCompletado={marcarCompletado}
      onAnterior={anterior}
      onSiguiente={siguiente}
      onRezarDeNuevo={rezarDeNuevo}
      onBack={() => router.back()}
      ajustes={(cerrar) => (
        <AjustesRezoSheet
          titulo="Ajustes del rosario"
          idioma={estado.idioma}
          onIdioma={setIdioma}
          misterioManual={estado.misterioManual}
          onMisterio={setMisterioManual}
          oraciones={estado.oraciones}
          onOracion={setOracionOpcional}
          autoavance={estado.autoavance}
          onAutoavance={setAutoavance}
          advertirReinicio={estado.pasoIndex > 0}
          onDismiss={cerrar}
        />
      )}
    />
  );
}

const s = StyleSheet.create({
  cargando: {
    flex: 1,
    backgroundColor: C.navy,
    alignItems: "center",
    justifyContent: "center",
  },
});
