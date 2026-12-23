import { C } from '@/constants/theme';
import { S } from '@/constants/spacing';
import { R } from '@/constants/radius';
import { sharedStyles } from '@/constants/shared-styles';
import { ThemedText } from "@/components/themed-text";
import CitasCea from "@/components/ui/citas-cea";
import { useSQLiteContext } from "expo-sqlite";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tabBarScrollY } from "@/utils/scroll-state";
import { getSantosDelDia, getMisalSantosDelDia } from '@/db/db';
import { colorLiturgicoDe, diaCea, detalleDe, nombreDe } from '@/db/calendario-aea';
import {
  COLOR_LITURGICO,
  diaLiturgico,
  esDiaDePrecepto,
  ETIQUETA_TIEMPO,
  etiquetaCiclos,
  parsearFecha,
} from '@/utils/calendario-liturgico';
import { hexDeColor, SIN_LECTURAS_MENSAJE, SIN_TEXTO_CON_CITAS_MENSAJE } from '@/utils/liturgia-ui';
import type { DiaCea, ColorCea } from '@/db/calendario-aea';
import type { ColorLiturgico, DiaLiturgico } from '@/utils/calendario-liturgico';
import type { Santo, MisalSantosEntry } from '@/types';

const handleScroll = (e: { nativeEvent: { contentOffset: { y: number } } }) => {
  tabBarScrollY.setValue(e.nativeEvent.contentOffset.y);
};

interface DiaLectura {
  fecha: string;
  titulo_misa: string;
  tieneEvangelio: number;
}

/** Cómo se marca un día en la grilla: color y rango (puerto de `MarcaDia`). */
interface MarcaDia {
  color: ColorCea | ColorLiturgico;
  solemnidad: boolean;
  precepto: boolean;
}

const MESES = [
  "", "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const DIAS_SEMANA = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

// Constantes de módulo: `new Date()` en el render es una llamada impura.
const HOY = new Date();
const HOY_STR = `${HOY.getFullYear()}-${String(HOY.getMonth() + 1).padStart(2, "0")}-${String(HOY.getDate()).padStart(2, "0")}`;
const HOY_ANO = HOY.getFullYear();
const HOY_MES = HOY.getMonth() + 1;

function diasEnMes(a: number, m: number): number {
  return new Date(a, m, 0).getDate();
}

/** Color, rango y precepto de cada día del mes (puerto de `marcasDelMes`): el calendario
 * de la CEA cuando el año está incluido; si no, los del cálculo propio por fecha. */
function marcasDelMes(ano: number, mes: number): Map<string, MarcaDia> {
  const total = diasEnMes(ano, mes);
  const marcas = new Map<string, MarcaDia>();
  for (let d = 1; d <= total; d++) {
    const fecha = parsearFecha(`${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    if (!fecha) continue;
    const cea = diaCea(fecha);
    const calculado = diaLiturgico(fecha);
    const color = cea ? colorLiturgicoDe(cea) ?? calculado.color : calculado.color;
    const solemnidad = cea
      ? cea.rango?.includes("Solemnidad") ?? false
      : calculado.rango === "solemnidad";
    marcas.set(`${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`, {
      color,
      solemnidad,
      precepto: esDiaDePrecepto(fecha),
    });
  }
  return marcas;
}

/** Fechas del mes con citas oficiales de la CEA: sus lecturas se pueden armar. */
function diasConCitasDelMes(ano: number, mes: number): Set<string> {
  const total = diasEnMes(ano, mes);
  const conCitas = new Set<string>();
  for (let d = 1; d <= total; d++) {
    const fecha = parsearFecha(`${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    if (fecha && diaCea(fecha)?.lecturas) {
      conCitas.add(`${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
  }
  return conCitas;
}

export default function CalendarioLiturgico() {
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const [ano, setAno] = useState(HOY_ANO);
  const [mes, setMes] = useState(HOY_MES);
  const [lecturas, setLecturas] = useState<Map<string, DiaLectura>>(new Map());
  const [loading, setLoading] = useState(true);
  const [santos, setSantos] = useState<Santo[]>([]);
  const [santoPropio, setSantoPropio] = useState<MisalSantosEntry | null>(null);

  const [selectedDate, setSelectedDate] = useState(HOY_STR);

  useEffect(() => {
    (async () => {
      const start = `${ano}-${String(mes).padStart(2, "0")}-01`;
      const end = `${ano}-${String(mes).padStart(2, "0")}-${diasEnMes(ano, mes)}`;
      try {
        const rows = await db.getAllAsync<DiaLectura>(
          `SELECT fecha, titulo_misa, CASE WHEN evangelio IS NOT NULL AND evangelio != '' THEN 1 ELSE 0 END as tieneEvangelio FROM lecturas WHERE fecha >= ? AND fecha <= ? ORDER BY fecha`,
          [start, end]
        );
        const map = new Map<string, DiaLectura>();
        for (const r of rows) map.set(r.fecha, r);
        setLecturas(map);
      } catch (e: unknown) { console.warn('[calendario]', e instanceof Error ? e.message : e); }
      setLoading(false);
    })();
  }, [db, ano, mes]);

  useEffect(() => {
    (async () => {
      const parts = selectedDate.split('-').map(Number);
      try {
        const [ss, ms] = await Promise.all([
          getSantosDelDia(db, parts[1], parts[2]),
          getMisalSantosDelDia(db, parts[1], parts[2]),
        ]);
        setSantos(ss);
        setSantoPropio(ms.find(e => e.colecta) ?? null);
      } catch (e: unknown) { console.warn('[calendario]', e instanceof Error ? e.message : e); }
    })();
  }, [db, selectedDate]);

  const diasConCitas = diasConCitasDelMes(ano, mes);
  const tieneLecturas = (fecha: string | null): boolean =>
    fecha != null && (lecturas.has(fecha) || diasConCitas.has(fecha));

  const marcas = marcasDelMes(ano, mes);

  const totalDias = diasEnMes(ano, mes);
  const primerDiaSemana = new Date(ano, mes - 1, 1).getDay();

  const celdas: React.ReactNode[] = [];
  for (let i = 0; i < primerDiaSemana; i++) {
    celdas.push(<View key={`empty-${i}`} style={styles.celda} />);
  }
  for (let d = 1; d <= totalDias; d++) {
    const fechaStr = `${ano}-${String(mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const esHoy = fechaStr === HOY_STR;
    const esSel = fechaStr === selectedDate;
    const marca = marcas.get(fechaStr);
    const conLecturas = tieneLecturas(fechaStr);
    celdas.push(
      <DiaCelda
        key={fechaStr}
        dia={d}
        esHoy={esHoy}
        seleccionado={esSel}
        conLecturas={conLecturas}
        marca={marca}
        onPress={() => {
          // Primer toque: muestra el día (día litúrgico, santos y citas). Segundo toque
          // sobre el mismo día: abre sus lecturas.
          if (fechaStr === selectedDate) {
            if (conLecturas) router.push(`/evangelio?fecha=${fechaStr}`);
          } else {
            setSelectedDate(fechaStr);
          }
        }}
      />
    );
  }

  const fechaParts = selectedDate.split('-');
  const diaLabel = `${parseInt(fechaParts[2])} de ${MESES[parseInt(fechaParts[1])].toLowerCase()} de ${fechaParts[0]}`;

  const fechaSel = parsearFecha(selectedDate);
  const diaSel: DiaLiturgico | null = fechaSel ? diaLiturgico(fechaSel) : null;
  const ceaSel: DiaCea | null = fechaSel ? diaCea(fechaSel) : null;
  const colorSel = ceaSel ? colorLiturgicoDe(ceaSel) ?? diaSel?.color ?? null : diaSel?.color ?? null;

  return (
    <View style={[sharedStyles.container, { paddingTop: insets.top }]}>
      <ThemedText style={styles.title}>Calendario Litúrgico</ThemedText>
      <ThemedText style={styles.subtitle}>Argentina · Conferencia Episcopal Argentina</ThemedText>

      <View style={styles.mesNav}>
        <TouchableOpacity onPress={() => { if (mes === 1) { setMes(12); setAno((a) => a - 1); } else { setMes((m) => m - 1); } }} style={styles.mesBtn}>
          <ThemedText style={styles.mesBtnText}>‹</ThemedText>
        </TouchableOpacity>
        <ThemedText style={styles.mesLabel}>{MESES[mes]} {ano}</ThemedText>
        <TouchableOpacity onPress={() => { if (mes === 12) { setMes(1); setAno((a) => a + 1); } else { setMes((m) => m + 1); } }} style={styles.mesBtn}>
          <ThemedText style={styles.mesBtnText}>›</ThemedText>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={C.gold} style={{ marginTop: S.huge }} />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} onScroll={handleScroll} scrollEventThrottle={16}>
          <View style={styles.semanaRow}>
            {DIAS_SEMANA.map((d) => (
              <View key={d} style={styles.semanaCelda}>
                <ThemedText style={styles.semanaLabel}>{d}</ThemedText>
              </View>
            ))}
          </View>
          <View style={styles.grid}>{celdas}</View>

          <View style={styles.leyenda}>
            <View style={styles.leyendaAnillo} />
            <ThemedText style={styles.leyendaTexto}> Solemnidad </ThemedText>
            <View style={styles.leyendaAnilloPrecepto} />
            <ThemedText style={styles.leyendaTexto}> Día de precepto · El puntito es el color del día</ThemedText>
          </View>

          <View style={styles.santosSection}>
            <ThemedText style={styles.sectionLabel}>DÍA LITÚRGICO</ThemedText>
            <ThemedText style={styles.diaLabel}>{diaLabel}</ThemedText>

            {diaSel ? (
              <View style={styles.diaLiturgico}>
                <ThemedText style={styles.diaNombre}>{(ceaSel ? nombreDe(ceaSel) : null) ?? diaSel.nombre}</ThemedText>
                {ceaSel && detalleDe(ceaSel) ? (
                  <ThemedText style={styles.diaDetalle}>{detalleDe(ceaSel)}</ThemedText>
                ) : null}
                {colorSel ? (
                  <View style={styles.colorRow}>
                    <View
                      style={[
                        styles.colorPunto,
                        { backgroundColor: colorSel === "blanco" ? C.text : hexDeColor(colorSel) },
                      ]}
                    />
                    <ThemedText style={styles.colorLinea}>
                      {`${ETIQUETA_TIEMPO[diaSel.tiempo]} · ${ceaSel ? ceaSel.color : COLOR_LITURGICO[diaSel.color].nombre} · ${etiquetaCiclos(diaSel)}`}
                    </ThemedText>
                  </View>
                ) : null}
                {ceaSel ? <CitasCea dia={ceaSel} /> : null}
                {tieneLecturas(selectedDate) ? (
                  <TouchableOpacity
                    onPress={() => router.push(`/evangelio?fecha=${selectedDate}`)}
                    style={styles.verLecturasBtn}
                  >
                    <ThemedText style={styles.verLecturasTexto}>Ver las lecturas ›</ThemedText>
                  </TouchableOpacity>
                ) : (
                  <ThemedText style={styles.sinLecturas}>
                    {ceaSel ? SIN_TEXTO_CON_CITAS_MENSAJE : SIN_LECTURAS_MENSAJE}
                  </ThemedText>
                )}
              </View>
            ) : null}

            <ThemedText style={styles.sectionSubLabel}>SANTOS DEL DÍA</ThemedText>

            {santos.length > 0 ? (
              <View style={styles.santosList}>
                {santos.map(s => (
                  <TouchableOpacity key={s.id} style={styles.santoCard} onPress={() => router.push(`/santo/${s.id}`)} activeOpacity={0.7}>
                    <ThemedText style={styles.santoName}>
                      {s.nombre}{s.titulo ? `, ${s.titulo}` : ''}
                    </ThemedText>
                    {s.biografia && s.biografia.length > 0 ? (
                      <ThemedText style={styles.santoChevron}>›</ThemedText>
                    ) : null}
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <ThemedText style={styles.sinSanto}>No hay santos registrados para este día</ThemedText>
            )}

            {santoPropio?.colecta ? (
              <View style={styles.propioSection}>
                <ThemedText style={styles.sectionSubLabel}>ORACIONES PROPIAS</ThemedText>
                {santoPropio.antifona_entrada ? (
                  <View style={styles.propioCard}>
                    <ThemedText style={styles.propioLabel}>Antífona de entrada</ThemedText>
                    <ThemedText style={styles.propioText}>{santoPropio.antifona_entrada}</ThemedText>
                  </View>
                ) : null}
                {santoPropio.colecta ? (
                  <View style={styles.propioCard}>
                    <ThemedText style={styles.propioLabel}>Oración colecta</ThemedText>
                    <ThemedText style={styles.propioText}>{santoPropio.colecta}</ThemedText>
                  </View>
                ) : null}
                {santoPropio.oracion_ofrendas ? (
                  <View style={styles.propioCard}>
                    <ThemedText style={styles.propioLabel}>Oración sobre las ofrendas</ThemedText>
                    <ThemedText style={styles.propioText}>{santoPropio.oracion_ofrendas}</ThemedText>
                  </View>
                ) : null}
                {santoPropio.prefacio ? (
                  <View style={styles.propioCard}>
                    <ThemedText style={styles.propioLabel}>Prefacio</ThemedText>
                    <ThemedText style={styles.propioText}>{santoPropio.prefacio}</ThemedText>
                  </View>
                ) : null}
                {santoPropio.antifona_comunion ? (
                  <View style={styles.propioCard}>
                    <ThemedText style={styles.propioLabel}>Antífona de comunión</ThemedText>
                    <ThemedText style={styles.propioText}>{santoPropio.antifona_comunion}</ThemedText>
                  </View>
                ) : null}
                {santoPropio.postcomunion ? (
                  <View style={styles.propioCard}>
                    <ThemedText style={styles.propioLabel}>Postcomunión</ThemedText>
                    <ThemedText style={styles.propioText}>{santoPropio.postcomunion}</ThemedText>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

/** Día de la grilla: número, puntito del color litúrgico debajo, anillo dorado en las
 * solemnidades (más tenue en los demás días de precepto), hoy en círculo dorado y el
 * seleccionado con borde dorado. Puerto de `DiaCelda` (`CalendarioScreen.kt`). */
function DiaCelda({
  dia,
  esHoy,
  seleccionado,
  conLecturas,
  marca,
  onPress,
}: {
  dia: number;
  esHoy: boolean;
  seleccionado: boolean;
  conLecturas: boolean;
  marca: MarcaDia | undefined;
  onPress: () => void;
}) {
  const colorPunto = marca ? (marca.color === "blanco" ? C.text : hexDeColor(marca.color)) : "transparent";
  return (
    <TouchableOpacity style={styles.celda} onPress={onPress} activeOpacity={0.6}>
      <View
        style={[
          styles.celdaCirculo,
          esHoy && styles.celdaHoy,
          seleccionado && !esHoy && styles.celdaSel,
          { borderWidth: seleccionado && !esHoy ? 2 : 1, borderColor: anillo(esHoy, seleccionado, marca) },
        ]}
      >
        <ThemedText
          style={[
            styles.diaNum,
            esHoy && styles.diaNumHoy,
            !esHoy && !conLecturas && styles.diaNumVacio,
            marca?.solemnidad && styles.diaNumSolemnidad,
          ]}
        >
          {dia}
        </ThemedText>
      </View>
      <View style={[styles.diaPunto, { backgroundColor: colorPunto }]} />
    </TouchableOpacity>
  );
}

function anillo(esHoy: boolean, seleccionado: boolean, marca: MarcaDia | undefined): string {
  if (esHoy || seleccionado) return C.gold;
  if (marca?.solemnidad) return "rgba(201, 168, 76, 0.8)";
  if (marca?.precepto) return C.goldDim;
  return "transparent";
}

const CELDA = 44;

const styles = StyleSheet.create({
  title: { color: C.text, fontSize: 22, fontWeight: '700', marginHorizontal: S.xl, marginBottom: S.xs },
  subtitle: { color: C.muted, fontSize: 13, marginHorizontal: S.xl },
  mesNav: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: S.xl, marginVertical: S.md },
  mesBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.navyLight, alignItems: "center", justifyContent: "center" },
  mesBtnText: { color: C.gold, fontSize: 24, fontWeight: "700", marginTop: Platform.OS === "android" ? -2 : -3 },
  mesLabel: { color: C.text, fontSize: 18, fontWeight: "600", minWidth: 150, textAlign: "center" },
  scrollContent: { paddingHorizontal: S.md, paddingBottom: 100 },
  semanaRow: { flexDirection: "row" },
  semanaCelda: { width: CELDA, height: 28, alignItems: "center", justifyContent: "center" },
  semanaLabel: { color: C.muted, fontSize: 12, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  celda: { width: CELDA, height: CELDA, alignItems: "center", justifyContent: "center" },
  celdaCirculo: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", marginTop: 2 },
  celdaHoy: { backgroundColor: C.gold },
  celdaSel: { backgroundColor: "rgba(201, 168, 76, 0.16)" },
  diaNum: { fontSize: 15, fontWeight: "500", color: C.text },
  diaNumHoy: { color: C.navy, fontWeight: "700" },
  diaNumVacio: { color: C.muted },
  diaNumSolemnidad: { fontWeight: "700" },
  diaPunto: { width: 6, height: 6, borderRadius: 3, marginTop: 3 },
  leyenda: { flexDirection: "row", alignItems: "center", justifyContent: "center", flexWrap: "wrap", marginTop: S.lg, paddingHorizontal: S.sm },
  leyendaAnillo: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: C.gold },
  leyendaAnilloPrecepto: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: C.goldDim, marginLeft: S.sm },
  leyendaTexto: { color: C.muted, fontSize: 12 },
  santosSection: { marginTop: S.xl, marginHorizontal: S.xs },
  sectionLabel: { color: C.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: S.xs },
  sectionSubLabel: { color: C.gold, fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: S.sm, marginTop: S.md },
  diaLabel: { color: C.text, fontSize: 14, fontWeight: '600', marginBottom: S.md },
  diaLiturgico: { marginBottom: S.xl },
  diaNombre: { color: C.text, fontSize: 14, fontWeight: '600', lineHeight: 21 },
  diaDetalle: { color: C.muted, fontSize: 13, lineHeight: 19, marginTop: S.xs },
  colorRow: { flexDirection: "row", alignItems: "center", marginTop: S.xs },
  colorPunto: { width: 10, height: 10, borderRadius: 5 },
  colorLinea: { color: C.muted, fontSize: 13, marginLeft: S.sm },
  verLecturasBtn: { alignSelf: "flex-start", backgroundColor: C.gold, borderRadius: R.lg, paddingHorizontal: S.xl, paddingVertical: S.md, marginTop: S.md },
  verLecturasTexto: { color: C.navy, fontSize: 14, fontWeight: "700" },
  sinLecturas: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: S.sm },
  santosList: { marginBottom: S.sm },
  santoCard: { backgroundColor: C.navyMid, padding: S.md, borderRadius: R.lg, marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
  santoName: { color: C.goldLight, fontSize: 14, lineHeight: 22, flex: 1 },
  santoChevron: { color: C.gold, fontSize: 20, marginLeft: S.sm },
  sinSanto: { color: C.muted, fontSize: 13, fontStyle: 'italic' },
  propioSection: {},
  propioCard: { backgroundColor: C.navyMid, padding: S.lg, borderRadius: R.lg, marginBottom: 10 },
  propioLabel: { color: C.gold, fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
  propioText: { color: C.text, fontSize: 14, lineHeight: 22 },
});
