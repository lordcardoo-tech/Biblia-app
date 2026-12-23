/**
 * Hoja inferior con los ajustes de un rezo guiado: idioma, misterios, oraciones opcionales,
 * velocidad del avance y tamaño de texto. Puerto de `AjustesRosarioSheet.kt` de la app
 * Android: los controles antes vivían en filas sobre el texto y en la cabecera; sacarlos a
 * una hoja deja la oración casi a pantalla completa, como Rosarium.
 *
 * Las secciones del rosario (idioma, misterios, oraciones) se muestran solo cuando se les
 * pasa su acción: la coronilla no las usa. Las etiquetas de la interfaz siguen siempre en
 * español; el idioma solo cambia los textos del rezo.
 */

import { C } from "@/constants/theme";
import { R } from "@/constants/radius";
import { S } from "@/constants/spacing";
import { ThemedText } from "@/components/themed-text";
import FontSizeControl from "@/components/font-size-control";
import {
  AUTOAVANCES,
  type ValorAutoavance,
} from "@/data/rosario-autoavance";
import {
  IDIOMAS_ROSARIO,
  type IdiomaRosario,
} from "@/data/rosario-textos";
import {
  MISTERIOS_MANUALES,
  ORACIONES_OPCIONALES,
  type OracionOpcional,
  type OracionesRosario,
  type ValorMisterioManual,
} from "@/data/rosario-steps";
import React from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface Props {
  titulo?: string;
  idioma?: IdiomaRosario;
  onIdioma?: (idioma: IdiomaRosario) => void;
  misterioManual?: ValorMisterioManual;
  onMisterio?: (misterio: ValorMisterioManual) => void;
  oraciones?: OracionesRosario;
  onOracion?: (opcion: OracionOpcional, incluida: boolean) => void;
  autoavance: ValorAutoavance;
  onAutoavance: (velocidad: ValorAutoavance) => void;
  advertirReinicio?: boolean;
  onDismiss: () => void;
}

export default function AjustesRezoSheet({
  titulo = "Ajustes del rosario",
  idioma,
  onIdioma,
  misterioManual,
  onMisterio,
  oraciones,
  onOracion,
  autoavance,
  onAutoavance,
  advertirReinicio = false,
  onDismiss,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent animationType="slide" onRequestClose={onDismiss}>
      <View style={s.fondo}>
        {/* El gesto de arrastre no existe en la hoja RN: tocar el fondo la descarta. */}
        <TouchableOpacity style={s.fondoTocable} onPress={onDismiss} activeOpacity={1} accessibilityLabel="Cerrar ajustes" />
        <View style={[s.hoja, { paddingBottom: insets.bottom + S.xxl }]}>
          <ThemedText style={s.titulo}>{titulo}</ThemedText>

          {idioma && onIdioma ? (
            <SeccionAjustes titulo="Idioma">
              <FilaPildoras>
                {IDIOMAS_ROSARIO.map((opcion) => (
                  <Pill
                    key={opcion.clave}
                    texto={opcion.etiqueta}
                    activa={opcion.clave === idioma}
                    onPress={() => onIdioma(opcion.clave)}
                  />
                ))}
              </FilaPildoras>
            </SeccionAjustes>
          ) : null}

          {misterioManual !== undefined && onMisterio ? (
            <SeccionAjustes titulo="Misterios">
              <FilaPildoras>
                {MISTERIOS_MANUALES.map((opcion) => (
                  <Pill
                    key={opcion.valor}
                    texto={opcion.etiqueta}
                    activa={opcion.valor === misterioManual}
                    onPress={() => onMisterio(opcion.valor)}
                  />
                ))}
              </FilaPildoras>
            </SeccionAjustes>
          ) : null}

          {oraciones && onOracion ? (
            <SeccionAjustes titulo="Oraciones">
              <FilaPildoras compacta>
                {ORACIONES_OPCIONALES.map((opcion) => {
                  const activa = oraciones[opcion.clave];
                  return (
                    <Pill
                      key={opcion.clave}
                      texto={opcion.etiqueta}
                      activa={activa}
                      compacta
                      onPress={() => onOracion(opcion.clave, !activa)}
                    />
                  );
                })}
              </FilaPildoras>
              {advertirReinicio ? (
                <ThemedText style={s.aviso}>
                  Cambiar las opciones reinicia el rezo de hoy.
                </ThemedText>
              ) : null}
            </SeccionAjustes>
          ) : null}

          <SeccionAjustes titulo="Avance">
            <FilaPildoras compacta>
              {AUTOAVANCES.map((opcion) => (
                <Pill
                  key={opcion.valor}
                  texto={opcion.etiqueta}
                  activa={opcion.valor === autoavance}
                  compacta
                  onPress={() => onAutoavance(opcion.valor)}
                />
              ))}
            </FilaPildoras>
          </SeccionAjustes>

          <SeccionAjustes titulo="Tamaño de texto">
            <FontSizeControl />
          </SeccionAjustes>

          <TouchableOpacity style={s.listo} onPress={onDismiss} activeOpacity={0.8}>
            <ThemedText style={s.listoTexto}>Listo</ThemedText>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

/** Título de sección de la hoja, al estilo de la sección INFORMACIÓN de Ajustes. */
function SeccionAjustes({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <>
      <ThemedText style={s.seccion}>{titulo}</ThemedText>
      {children}
    </>
  );
}

/** Fila de píldoras desplazable cuando no caben todas en pantalla. */
function FilaPildoras({ compacta = false, children }: { compacta?: boolean; children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={compacta ? s.pildorasCompactas : s.pildoras}
    >
      {children}
    </ScrollView>
  );
}

/** Píldora de los ajustes: rellena en oro cuando la opción está activa. */
function Pill({
  texto,
  activa,
  compacta = false,
  onPress,
}: {
  texto: string;
  activa: boolean;
  compacta?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[
        s.pildora,
        compacta && s.pildoraCompacta,
        activa ? s.pildoraActiva : s.pildoraInactiva,
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityState={{ selected: activa }}
    >
      <ThemedText
        style={[s.pildoraTexto, compacta && s.pildoraCompactaTexto, activa ? s.pildoraTextoActiva : s.pildoraTextoInactiva]}
      >
        {texto}
      </ThemedText>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  fondo: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  fondoTocable: { flex: 1 },
  hoja: {
    backgroundColor: C.navyLight,
    borderTopLeftRadius: R.xl,
    borderTopRightRadius: R.xl,
    paddingTop: S.xl,
    paddingHorizontal: S.xl,
  },
  titulo: { color: C.text, fontSize: 18, fontWeight: "700" },
  seccion: {
    color: C.goldLight,
    fontSize: 13,
    fontWeight: "600",
    marginTop: S.lg,
    marginBottom: S.sm,
  },
  pildoras: { flexDirection: "row", gap: S.sm },
  pildorasCompactas: { flexDirection: "row", gap: S.sm, alignItems: "center" },
  pildora: {
    minHeight: 40,
    borderRadius: R.xxl,
    paddingHorizontal: S.lg,
    justifyContent: "center",
    borderWidth: 1,
  },
  pildoraCompacta: { paddingHorizontal: S.md },
  pildoraActiva: { backgroundColor: C.gold, borderColor: C.gold },
  pildoraInactiva: { backgroundColor: "transparent", borderColor: C.goldDim },
  pildoraTexto: { fontSize: 13, fontWeight: "600" },
  pildoraCompactaTexto: { fontSize: 12 },
  pildoraTextoActiva: { color: C.navy },
  pildoraTextoInactiva: { color: C.gold },
  aviso: { color: C.muted, fontSize: 12, marginTop: S.sm },
  listo: {
    marginTop: S.xl,
    backgroundColor: C.goldDim,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.gold,
    paddingVertical: S.lg,
    alignItems: "center",
  },
  listoTexto: { color: C.goldLight, fontSize: 16, fontWeight: "700" },
});
