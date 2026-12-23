/**
 * Lectura de una novena día por día, con el tamaño de letra del usuario y el progreso por
 * día. Puerto de `NovenaDetalleScreen` de la app Android: abre la novena en el primer día
 * sin rezar, los días ya rezados se marcan con un tilde en la fila de días, el botón marca o
 * desmarca el día en curso y, al completar los nueve, permite empezar de nuevo.
 *
 * El texto de cada día se limpia con `utils/novenas.ts` (port de `limpiarTextoNovena` de la
 * app Android), que reconstruye los párrafos que el scraper dejó cortados.
 */

import { C } from "@/constants/theme";
import { R } from '@/constants/radius';
import { S } from '@/constants/spacing';
import { sharedStyles } from '@/constants/shared-styles';
import ScreenHeader from "@/components/ui/screen-header";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import FontSizeControl from "@/components/font-size-control";
import { useFontSize, fs } from "@/contexts/font-size";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDbQuery } from "@/hooks/use-db-query";
import {
  etiquetaProgreso,
  prepararDiaNovena,
  type DiaNovenaLimpio,
} from "@/utils/novenas";
import {
  leerProgresoNovenas,
  marcarDiaNovena,
  reiniciarNovena,
} from "@/data/novenas-progreso";

interface NovenaDiaCrudo {
  id: number;
  dia: number;
  titulo: string;
  texto: string;
}

interface NovenaData {
  titulo: string;
  dias: DiaNovenaLimpio[];
}

function fetchNovena(db: import("expo-sqlite").SQLiteDatabase, id: string): Promise<NovenaData> {
  return db.getFirstAsync<{ titulo: string }>("SELECT titulo FROM novenas WHERE id = ?", [Number(id)]).then((nov) =>
    db
      .getAllAsync<NovenaDiaCrudo>(
        "SELECT id, dia, titulo, texto FROM novena_dias WHERE novena_id = ? ORDER BY dia",
        [Number(id)],
      )
      .then((dias) => ({
        titulo: nov?.titulo ?? "",
        dias: dias.map((d) => prepararDiaNovena(d.dia, d.titulo, d.texto)),
      })),
  );
}

export default function NovenaDetalleScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { multiplier } = useFontSize();
  const [diaSel, setDiaSel] = useState(1);
  const [rezados, setRezados] = useState<Set<number>>(new Set());

  const { data } = useDbQuery(
    (db) => (id ? fetchNovena(db, id) : Promise.resolve<NovenaData>({ titulo: "", dias: [] })),
    [id],
  );

  const titulo = data?.titulo ?? "";
  const dias = data?.dias ?? [];
  const diaActual = dias.find((d) => d.dia === diaSel);
  const novenaId = id ? Number(id) : null;
  const completa = dias.length > 0 && dias.every((d) => rezados.has(d.dia));

  // Abre la novena en el primer día que falta rezar (o el 1 si está completa o sin empezar).
  useEffect(() => {
    if (!data) return;
    void (async () => {
      const progreso = await leerProgresoNovenas();
      const guardados = new Set(id ? (progreso[id] ?? []) : []);
      setRezados(guardados);
      const siguiente = data.dias.find((d) => !guardados.has(d.dia))?.dia ?? data.dias[0]?.dia ?? 1;
      setDiaSel(siguiente);
    })();
  }, [data, id]);

  const alternarDia = () => {
    if (!novenaId || !diaActual) return;
    const nuevos = new Set(rezados);
    if (nuevos.has(diaActual.dia)) nuevos.delete(diaActual.dia);
    else nuevos.add(diaActual.dia);
    setRezados(nuevos);
    void marcarDiaNovena(novenaId, diaActual.dia, !rezados.has(diaActual.dia));
  };

  const empezarDeNuevo = () => {
    if (!novenaId) return;
    setRezados(new Set());
    setDiaSel(dias[0]?.dia ?? 1);
    void reiniciarNovena(novenaId);
  };

  return (
    <View style={[sharedStyles.container, { paddingTop: insets.top }]}>
      <ScreenHeader
        title={titulo || "Novena"}
        subtitle={etiquetaProgreso(rezados.size, dias.length)}
        showBack
        onBack={() => router.back()}
        rightSlot={<FontSizeControl />}
      />

      <View style={s.diaRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.diaScroll}>
          {dias.map((d) => {
            const activo = d.dia === diaSel;
            const rezado = rezados.has(d.dia);
            return (
              <TouchableOpacity
                key={d.dia}
                style={[s.diaBtn, activo && s.diaBtnActive]}
                onPress={() => setDiaSel(d.dia)}
                activeOpacity={0.7}
              >
                <ThemedText style={[s.diaBtnText, activo && s.diaBtnTextActive]}>
                  Día {d.dia}
                </ThemedText>
                {rezado ? <IconSymbol name="check" size={14} color={activo ? C.gold : C.goldDim} /> : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {diaActual ? (
          <>
            <ThemedText style={s.diaTitulo}>{diaActual.titulo}</ThemedText>
            {diaActual.parrafos.map((p, i) => (
              <ThemedText
                key={i}
                style={[s.paragraph, { fontSize: fs(16, multiplier), lineHeight: fs(28, multiplier) }]}
              >
                {p}
              </ThemedText>
            ))}

            <View style={s.acciones}>
              <TouchableOpacity
                style={[s.marcarBtn, rezados.has(diaActual.dia) ? s.marcarBtnRezado : null]}
                onPress={alternarDia}
                activeOpacity={0.7}
              >
                <ThemedText style={[s.marcarTexto, rezados.has(diaActual.dia) ? s.marcarTextoRezado : null]}>
                  {rezados.has(diaActual.dia) ? "Día rezado" : "Marcar el día como rezado"}
                </ThemedText>
              </TouchableOpacity>
              {completa ? (
                <>
                  <ThemedText style={s.completa}>Completaste la novena.</ThemedText>
                  <TouchableOpacity onPress={empezarDeNuevo} activeOpacity={0.7}>
                    <ThemedText style={s.reiniciar}>Empezar de nuevo</ThemedText>
                  </TouchableOpacity>
                </>
              ) : null}
            </View>
          </>
        ) : (
          <ThemedText style={s.loading}>Cargando…</ThemedText>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  diaRow: {
    borderBottomWidth: 1, borderBottomColor: C.sep, backgroundColor: C.navyMid,
    paddingVertical: S.sm,
  },
  diaScroll: { paddingHorizontal: S.lg, gap: S.sm },
  diaBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    minHeight: 40, paddingHorizontal: S.lg, paddingVertical: S.sm,
    borderRadius: R.xxl, backgroundColor: C.navy, borderWidth: 1, borderColor: C.sep,
  },
  diaBtnActive: { backgroundColor: "rgba(201, 168, 76, 0.16)", borderColor: C.goldDim },
  diaBtnText: { color: C.muted, fontSize: 13, fontWeight: "600" },
  diaBtnTextActive: { color: C.gold, fontWeight: "700" },
  content: { padding: S.xl, paddingBottom: S.massive },
  loading: { color: C.muted, fontSize: 15, textAlign: "center", marginTop: S.huge },
  diaTitulo: { color: C.gold, fontSize: 18, fontWeight: "700", marginBottom: S.lg },
  paragraph: { color: C.text, lineHeight: 28, marginBottom: S.lg },
  acciones: { alignItems: "center", marginTop: S.lg },
  marcarBtn: {
    alignSelf: "stretch",
    backgroundColor: C.gold,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.gold,
    paddingVertical: S.lg,
    alignItems: "center",
  },
  marcarBtnRezado: { backgroundColor: C.navyMid, borderColor: C.goldDim },
  marcarTexto: { color: C.navy, fontSize: 16, fontWeight: "700", textAlign: "center" },
  marcarTextoRezado: { color: C.gold },
  completa: { color: C.text, fontSize: 14, marginTop: S.lg },
  reiniciar: { color: C.gold, fontSize: 14, fontWeight: "700", paddingHorizontal: S.lg, paddingVertical: S.md },
});
