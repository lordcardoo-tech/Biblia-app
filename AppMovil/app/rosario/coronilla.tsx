/**
 * Coronilla de la Divina Misericordia: el mismo runner que el rosario, sin idioma, misterios
 * ni oraciones opcionales. Puerto del port Android (`CoronillaScreen.kt` + `CoronillaSteps.kt`):
 * los textos y los ids de los 64 pasos son los de la RN original; la velocidad del avance
 * automático es una preferencia propia (`coronilla_autoavance`).
 */

import AjustesRezoSheet from "@/components/ajustes-rezo-sheet";
import RezoGuiado from "@/components/rezo-guiado";
import { generarPasosCoronilla } from "@/data/coronilla-steps";
import { leerProgresoRezo, guardarProgresoRezo, registrarRezoCompletado } from "@/data/rezo-progreso";
import {
  guardarAutoavanceCoronilla,
  leerAutoavanceCoronilla,
} from "@/data/rezo-prefs";
import {
  type ValorAutoavance,
} from "@/data/rosario-autoavance";
import { PASO_COMPLETADO_ID } from "@/data/rosario-steps";
import { hoy } from "@/utils/date";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { C } from "@/constants/theme";

/** Claves de racha y progreso que la RN ya usa. */
const CLAVE = "racha_coronilla_ultima";

interface EstadoCoronilla {
  fecha: string;
  pasos: ReturnType<typeof generarPasosCoronilla>;
  pasoIndex: number;
  completado: boolean;
  autoavance: ValorAutoavance;
}

export default function CoronillaScreen() {
  const [estado, setEstado] = useState<EstadoCoronilla | null>(null);

  // Al entrar restaura el paso guardado del día (solo si quedó un rezo sin terminar).
  useEffect(() => {
    (async () => {
      const [autoavance, progreso] = await Promise.all([
        leerAutoavanceCoronilla(),
        leerProgresoRezo(CLAVE),
      ]);
      const fecha = hoy();
      const pasos = generarPasosCoronilla();
      const total = pasos.length;
      let pasoIndex = 0;
      if (progreso && progreso.fechaIso === fecha && progreso.paso > 0 && progreso.paso < total) {
        pasoIndex = progreso.paso;
      }
      setEstado({ fecha, pasos, pasoIndex, completado: false, autoavance });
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
    if (!estado.completado) void guardarProgresoRezo(CLAVE, estado.fecha, d);
  };

  const marcarCompletado = () => {
    if (estado.completado) return;
    const paso = estado.pasos[estado.pasoIndex];
    if (!paso || paso.id !== PASO_COMPLETADO_ID) return;
    setEstado({ ...estado, completado: true });
    void registrarRezoCompletado(CLAVE, estado.fecha);
  };

  const setAutoavance = (velocidad: ValorAutoavance) => {
    if (velocidad === estado.autoavance) return;
    setEstado({ ...estado, autoavance: velocidad });
    guardarAutoavanceCoronilla(velocidad);
  };

  return (
    <RezoGuiado
      titulo="Coronilla"
      pasos={estado.pasos}
      pasoIndex={estado.pasoIndex}
      autoavance={estado.autoavance}
      onCompletado={marcarCompletado}
      onAnterior={() => moverA(estado.pasoIndex - 1)}
      onSiguiente={() => moverA(estado.pasoIndex + 1)}
      onRezarDeNuevo={() => setEstado({ ...estado, pasoIndex: 0 })}
      onBack={() => router.back()}
      ajustes={(cerrar) => (
        <AjustesRezoSheet
          titulo="Ajustes de la coronilla"
          autoavance={estado.autoavance}
          onAutoavance={setAutoavance}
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
