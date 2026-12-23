/**
 * Runner de un rezo guiado paso a paso (rosario y coronilla). Puerto de `RezoGuiado`
 * (`ui/oracion/RosarioScreen.kt`) de la app Android, que a su vez portea el `PrayerRunner`
 * de la RN original: cabecera con progreso y engranaje de ajustes, cuentas de la decena
 * en curso con su hilo, texto del paso, avance automático y footer
 * Anterior / Amén · Siguiente / Rezar de nuevo + Salir.
 *
 * El estado vive en la pantalla de cada rezo; el reloj de arena del hilo y las cuentas
 * son las únicas piezas visuales nuevas respecto de la RN original.
 */

import { C } from "@/constants/theme";
import { R } from "@/constants/radius";
import { S } from "@/constants/spacing";
import { ThemedText } from "@/components/themed-text";
import ScreenHeader from "@/components/ui/screen-header";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useFontSize, fs } from "@/contexts/font-size";
import {
  AUTOAVANCE_APAGADO,
  duracionPasoSegundos,
  type ValorAutoavance,
} from "@/data/rosario-autoavance";
import { PASO_COMPLETADO_ID } from "@/data/rosario-steps";
import type { Step } from "@/data/rosario-textos";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Cuentas de una decena del rosario. */
const CUENTAS_POR_DECENA = 10;

/** Diámetro máximo de cada cuenta; se reduce si la fila no cabe. */
const TAMANO_CUENTA_MAX = 18;
/** Separación mínima y máxima entre cuentas; el hilo asoma en estos tramos. */
const SEPARACION_CUENTA_MIN = 4;
const SEPARACION_CUENTA_MAX = 10;
/** Grosor del hilo que une las cuentas. */
const GROSOR_HILO = 2;

/**
 * Fracción del hilo, entre el centro de la primera cuenta y el de la última, que cubren las
 * `completadas` avemarías. La primera cuenta todavía no une nada; con las diez el hilo está
 * completo. Puerto de `fraccionHiloDecena` (`RosarioHilo.kt`).
 */
function fraccionHiloDecena(completadas: number): number {
  const cuentas = Math.max(0, Math.min(CUENTAS_POR_DECENA, completadas));
  return Math.max(0, cuentas - 1) / (CUENTAS_POR_DECENA - 1);
}

interface Props {
  titulo: string;
  /** Aparece en la cabecera: "Paso X de Y" y, con el avance activo, " · Auto". */
  isLoading?: boolean;
  pasos: Step[];
  pasoIndex: number;
  autoavance: ValorAutoavance;
  onCompletado: () => void;
  onAnterior: () => void;
  onSiguiente: () => void;
  onRezarDeNuevo: () => void;
  onBack: () => void;
  /** Hoja de ajustes del rezo; recibe la función que la cierra. */
  ajustes: (cerrar: () => void) => React.ReactNode;
}

export default function RezoGuiado({
  titulo,
  isLoading = false,
  pasos,
  pasoIndex,
  autoavance,
  onCompletado,
  onAnterior,
  onSiguiente,
  onRezarDeNuevo,
  onBack,
  ajustes,
}: Props) {
  const insets = useSafeAreaInsets();
  const { multiplier } = useFontSize();

  const paso = pasos[pasoIndex];
  const total = pasos.length;

  const [mostrarAjustes, setMostrarAjustes] = useState(false);

  // Los callbacks cambian en cada render (cierran sobre el estado del rezo); las acciones
  // asíncronas leen la última versión por ref para poder declarar efectos con deps
  // estables, igual que el LaunchedEffect de la app Android. La sincronización corre en
  // efectos sin deps y antes de los que las usan.
  const onSiguienteRef = useRef(onSiguiente);
  const onCompletadoRef = useRef(onCompletado);
  useEffect(() => {
    onSiguienteRef.current = onSiguiente;
    onCompletadoRef.current = onCompletado;
  });

  // Al pisar el paso final —avanzando o al reanudar— se registra la racha una sola vez.
  useEffect(() => {
    if (paso?.id === PASO_COMPLETADO_ID) {
      onCompletadoRef.current();
    }
  }, [paso?.id]);

  // Avance automático: cada paso se muestra el tiempo que lleva rezarlo. El efecto se
  // reinicia al cambiar de paso, de velocidad o de lista (opciones de oración), y se
  // detiene en el paso de completado. Con la hoja de ajustes abierta se pausa para que el
  // rezo no siga solo mientras se cambia una opción.
  useEffect(() => {
    if (mostrarAjustes) return;
    const actual = pasos[pasoIndex];
    if (!actual) return;
    if (autoavance === AUTOAVANCE_APAGADO || actual.id === PASO_COMPLETADO_ID) return;
    const timer = setTimeout(() => {
      onSiguienteRef.current();
    }, duracionPasoSegundos(actual, autoavance) * 1000);
    return () => clearTimeout(timer);
  }, [pasos, pasoIndex, autoavance, mostrarAjustes]);

  // Con el avance activo la pantalla no debe apagarse mientras se reza.
  useEffect(() => {
    if (autoavance === AUTOAVANCE_APAGADO) return;
    activateKeepAwakeAsync().catch((e: unknown) =>
      console.warn("[rezo] pantalla despierta falló:", e instanceof Error ? e.message : e),
    );
    return () => {
      deactivateKeepAwake();
    };
  }, [autoavance]);

  if (isLoading || !paso) {
    return (
      <View style={[s.safe, s.cargando, { paddingTop: insets.top }]}>
        <StatusBar barStyle="light-content" backgroundColor={C.navy} />
        <ActivityIndicator size="large" color={C.gold} />
      </View>
    );
  }

  const misterioActual = paso.mysteryIndex ?? -1;
  const avesCompletadas = pasos
    .slice(0, pasoIndex + 1)
    .filter((p) => p.mysteryIndex === misterioActual && (p.hailMaryIndex ?? 0) > 0).length;
  const mostrarCuentas = misterioActual >= 0 && paso.id !== PASO_COMPLETADO_ID;

  const auto = autoavance !== AUTOAVANCE_APAGADO ? " · Auto" : "";

  return (
    <View style={[s.safe, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.navy} />

      <ScreenHeader
        title={titulo}
        subtitle={`Paso ${Math.min(pasoIndex + 1, total)} de ${total}${auto}`}
        showBack
        onBack={onBack}
        rightSlot={
          <TouchableOpacity
            onPress={() => setMostrarAjustes(true)}
            style={s.ajustesBtn}
            activeOpacity={0.7}
            accessibilityLabel="Ajustes del rezo"
          >
            <IconSymbol name="gearshape" size={18} color={C.gold} />
          </TouchableOpacity>
        }
      />

      {mostrarCuentas && (
        <CuentasDecena
          label={paso.subtitle ?? ""}
          completadas={avesCompletadas}
        />
      )}

      <ScrollView
        style={s.contentArea}
        contentContainerStyle={s.contentInner}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View key={paso.id} entering={FadeIn.duration(350)} exiting={FadeOut.duration(200)}>
          <View style={s.stepBadge}>
            <ThemedText style={s.stepBadgeText}>{paso.title}</ThemedText>
          </View>

          {paso.subtitle && !mostrarCuentas ? (
            <ThemedText style={s.subtitle}>{paso.subtitle}</ThemedText>
          ) : null}

          <ThemedText style={[s.prayerText, { fontSize: fs(17, multiplier), lineHeight: fs(30, multiplier) }]}>
            {paso.text}
          </ThemedText>
        </Animated.View>
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>
        {paso.id !== PASO_COMPLETADO_ID ? (
          <View style={s.footerRow}>
            {pasoIndex > 0 && (
              <TouchableOpacity style={s.prevBtn} onPress={onAnterior} activeOpacity={0.8}>
                <ThemedText style={s.prevBtnText}>← Anterior</ThemedText>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[s.nextBtn, pasoIndex > 0 && s.nextBtnFlex]}
              onPress={onSiguiente}
              activeOpacity={0.8}
            >
              <ThemedText style={s.nextBtnText}>Amén · Siguiente</ThemedText>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={s.footerRow}>
            <TouchableOpacity style={s.prevBtn} onPress={onRezarDeNuevo} activeOpacity={0.8}>
              <ThemedText style={s.prevBtnText}>Rezar de nuevo</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity style={s.nextBtn} onPress={onBack} activeOpacity={0.8}>
              <ThemedText style={s.nextBtnText}>Salir</ThemedText>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {mostrarAjustes && ajustes(() => setMostrarAjustes(false))}
    </View>
  );
}

/**
 * Cuentas de la decena en curso: el nombre del misterio ("Misterio N de 5 · Gozosos"), el
 * hilo que une las cuentas y diez cuentas que se encienden con cada avemaría rezada.
 * El hilo se enciende de centro a centro; la última cuenta rezada se destaca con un leve
 * realce. El fundido de color de las cuentas es el guiño a las transiciones entre decenas
 * de Rosarium (MIT, © 2024 Krixec).
 */
function CuentasDecena({ label, completadas }: { label: string; completadas: number }) {
  const [ancho, setAncho] = useState(0);

  // El diámetro se ajusta al ancho disponible para que las diez cuentas llenen la fila sin
  // apretarse en pantallas angostas ni quedar perdidas en las anchas. El hilo vive dentro
  // de la fila: va del centro de la primera cuenta al de la última.
  const contenido = Math.max(0, ancho - 2 * S.xl);
  const tamano = Math.max(
    1,
    Math.min(
      TAMANO_CUENTA_MAX,
      (contenido - SEPARACION_CUENTA_MIN * (CUENTAS_POR_DECENA - 1)) / CUENTAS_POR_DECENA,
    ),
  );
  const separacion = Math.max(
    SEPARACION_CUENTA_MIN,
    Math.min(SEPARACION_CUENTA_MAX, (contenido - tamano * CUENTAS_POR_DECENA) / (CUENTAS_POR_DECENA - 1)),
  );
  const fraccion = fraccionHiloDecena(completadas);
  const largoFila = tamano * CUENTAS_POR_DECENA + separacion * (CUENTAS_POR_DECENA - 1);
  const largoHilo = Math.max(0, largoFila - tamano);

  return (
    <View style={s.beadsContainer} onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
      <ThemedText style={s.beadsLabel}>{label}</ThemedText>
      {ancho > 0 && (
        <View style={[s.beadsRow, { gap: separacion }]}>
          {/* Hilo apagado: marca el recorrido completo y se ve entre las cuentas. */}
          <View
            style={[
              s.hilo,
              { left: tamano / 2, width: largoHilo, top: tamano / 2 - GROSOR_HILO / 2, opacity: 0.4 },
            ]}
          />
          {/* Hilo encendido: crece hasta la última avemaría completada. */}
          {fraccion > 0 && (
            <LinearGradient
              colors={[C.goldDim, C.goldLight]}
              style={[
                s.hilo,
                {
                  left: tamano / 2,
                  width: largoHilo * fraccion,
                  top: tamano / 2 - GROSOR_HILO / 2,
                  opacity: 1,
                },
              ]}
            />
          )}
          {Array.from({ length: CUENTAS_POR_DECENA }, (_, i) => {
            const activa = i < completadas;
            // La última cuenta rezada se destaca con un leve realce.
            const actual = i === completadas - 1;
            return (
              <View
                key={i}
                style={[
                  s.bead,
                  {
                    width: tamano,
                    height: tamano,
                    borderRadius: tamano / 2,
                    backgroundColor: activa ? C.gold : C.navyLight,
                    borderColor: activa ? C.goldLight : C.goldDim,
                    borderWidth: actual ? 2 : 1,
                    transform: [{ scale: actual ? 1.2 : 1 }],
                  },
                ]}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.navy },
  cargando: { alignItems: "center", justifyContent: "center" },
  ajustesBtn: {
    width: 36,
    height: 36,
    borderRadius: R.full,
    backgroundColor: C.navyLight,
    borderWidth: 1,
    borderColor: C.goldDim,
    alignItems: "center",
    justifyContent: "center",
  },
  beadsContainer: {
    alignItems: "center",
    paddingVertical: S.md,
    borderBottomWidth: 1,
    borderBottomColor: C.sep,
  },
  beadsLabel: {
    color: C.goldLight,
    fontSize: 11,
    fontWeight: "600",
    marginBottom: S.sm,
    letterSpacing: 0.5,
  },
  hilo: {
    position: "absolute",
    height: GROSOR_HILO,
    borderRadius: GROSOR_HILO / 2,
  },
  beadsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  bead: { backgroundColor: C.navyLight, borderColor: C.goldDim },
  contentArea: { flex: 1 },
  contentInner: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: S.xxl,
    paddingVertical: S.xl,
    paddingBottom: S.massive,
  },
  stepBadge: {
    alignSelf: "flex-start",
    backgroundColor: C.goldDim,
    borderRadius: R.md,
    paddingHorizontal: S.lg,
    paddingVertical: S.sm,
    marginBottom: S.lg,
  },
  stepBadgeText: { color: C.goldLight, fontSize: 13, fontWeight: "800", letterSpacing: 0.5 },
  subtitle: { color: C.muted, fontSize: 12, fontStyle: "italic", marginBottom: S.md },
  prayerText: { color: C.text, textAlign: "center" },
  footer: {
    paddingHorizontal: S.xl,
    paddingTop: S.md,
    backgroundColor: C.navy,
    borderTopWidth: 1,
    borderTopColor: C.goldDim,
  },
  footerRow: { flexDirection: "row", gap: S.md },
  prevBtn: {
    flex: 1,
    backgroundColor: C.navyLight,
    borderRadius: R.lg,
    paddingVertical: S.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.goldDim,
  },
  prevBtnText: { color: C.muted, fontSize: 16, fontWeight: "600" },
  nextBtn: {
    backgroundColor: C.goldDim,
    borderRadius: R.lg,
    paddingVertical: S.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.gold,
  },
  nextBtnFlex: { flex: 2 },
  nextBtnText: { color: C.goldLight, fontSize: 16, fontWeight: "700", letterSpacing: 0.5 },
});
