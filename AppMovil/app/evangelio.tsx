import { C } from '@/constants/theme';
import { S } from '@/constants/spacing';
import { R } from '@/constants/radius';
import { sharedStyles } from '@/constants/shared-styles';
import { ThemedText } from "@/components/themed-text";
import ScreenHeader from "@/components/ui/screen-header";
import ReadingSection from "@/components/reading-section";
import CitasCea from "@/components/ui/citas-cea";
import { router, useLocalSearchParams } from "expo-router";
import {
  getLecturasDelDia,
  getMisalSantosDelDia,
  getSantosDelDia,
} from "@/db/db";
import type { Lectura, LecturasDelDia, MisalSantosEntry, Santo } from "@/types";
import { colorLiturgicoDe, nombreDe } from "@/db/calendario-aea";
import FavBtn from "@/components/fav-btn";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDbQuery } from "@/hooks/use-db-query";
import type { SQLiteDatabase } from "expo-sqlite";
import { formatoFecha, hoy } from "@/utils/date";
import {
  COLOR_LITURGICO,
  diaLiturgicoDe,
  ETIQUETA_TIEMPO,
  etiquetaCiclos,
} from "@/utils/calendario-liturgico";
import {
  compactarVersos,
  hexDeColor,
  LECTURA_DIFIERE_MENSAJE,
  lecturaDifiereDe,
  SIN_LECTURAS_MENSAJE,
  SIN_TEXTO_CON_CITAS_MENSAJE,
  TEXTO_ARMADO_MENSAJE,
} from "@/utils/liturgia-ui";
import { citaLegible } from "@/utils/citas-biblicas";

// ─── Carga del día ────────────────────────────────────────────────────────────

interface DatosDia {
  resuelta: LecturasDelDia;
  santos: Santo[];
  /** Oraciones propias del santo en el Misal, si las hay. */
  propioSanto: MisalSantosEntry | null;
}

async function cargarDia(db: SQLiteDatabase, fecha: string): Promise<DatosDia> {
  const [y, m, d] = fecha.split("-").map(Number);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return { resuelta: await getLecturasDelDia(db, fecha), santos: [], propioSanto: null };
  }
  const [resuelta, santos, propios] = await Promise.all([
    getLecturasDelDia(db, fecha),
    getSantosDelDia(db, m, d),
    getMisalSantosDelDia(db, m, d),
  ]);
  return { resuelta, santos, propioSanto: propios.find((p) => p.colecta) ?? null };
}

// ─── Pantalla ────────────────────────────────────────────────────────────────

export default function EvangelioScreen() {
  const insets = useSafeAreaInsets();
  const { fecha: fechaParam } = useLocalSearchParams<{ fecha?: string }>();
  const targetDate = fechaParam ?? hoy();

  const { data, loading, error, refetch: cargar } = useDbQuery(
    (db) => cargarDia(db, targetDate),
    [targetDate],
  );

  if (loading) {
    return (
      <View style={[s.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={C.gold} />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={[s.centered, { paddingTop: insets.top }]}>
        <ThemedText style={s.errorText}>{error ?? "No se pudieron cargar las lecturas."}</ThemedText>
        <TouchableOpacity onPress={cargar} style={s.reintentarBtn}>
          <ThemedText style={s.reintentarText}>Reintentar</ThemedText>
        </TouchableOpacity>
      </View>
    );
  }

  // La fecha no tiene lecturas cargadas: no es un error ni se arregla reintentando,
  // así que se muestra el día litúrgico y qué hacer.
  if (!data.resuelta.lectura) {
    return (
      <ScrollView
        style={[sharedStyles.container, { paddingTop: insets.top }]}
        contentContainerStyle={s.content}
      >
        <ScreenHeader
          title="Evangelio del día"
          subtitle={formatoFecha(targetDate)}
          showBack
          onBack={() => router.back()}
        />
        <SinLecturasBody fecha={targetDate} cea={data.resuelta.diaCea} />
      </ScrollView>
    );
  }

  return <ContenidoConLecturas data={data} />;
}

// ─── Sin lecturas ────────────────────────────────────────────────────────────

function SinLecturasBody({ fecha, cea }: { fecha: string; cea: LecturasDelDia["diaCea"] }) {
  const dia = diaLiturgicoDe(fecha);
  const colorDelDia = cea ? colorLiturgicoDe(cea) ?? dia?.color ?? "verde" : dia?.color ?? "verde";
  return (
    <View style={s.sinLecturas}>
      {dia ? (
        <>
          <ThemedText style={s.sinTitulo}>{(cea ? nombreDe(cea) : null) ?? dia.nombre}</ThemedText>
          <View style={s.sinFila}>
            <View
              style={[
                s.sinPunto,
                { backgroundColor: colorDelDia === "blanco" ? C.text : hexDeColor(colorDelDia) },
              ]}
            />
            <ThemedText style={s.sinLinea}>
              {`${ETIQUETA_TIEMPO[dia.tiempo]} · ${cea ? cea.color : COLOR_LITURGICO[dia.color].nombre} · ${etiquetaCiclos(dia)}`}
            </ThemedText>
          </View>
        </>
      ) : null}
      {cea ? <CitasCea dia={cea} /> : null}
      <ThemedText style={s.sinMensaje}>
        {cea ? SIN_TEXTO_CON_CITAS_MENSAJE : SIN_LECTURAS_MENSAJE}
      </ThemedText>
      <TouchableOpacity onPress={() => router.push("/biblia")} style={s.botonBiblia}>
        <ThemedText style={s.botonTexto}>Abrir la Biblia</ThemedText>
      </TouchableOpacity>
    </View>
  );
}

// ─── Con lecturas: secciones + pestañas ──────────────────────────────────────

/** Una parte de la pantalla; las que tienen chip aparecen en la fila de pestañas. */
interface Seccion {
  chip: string | null;
  render: () => React.ReactNode;
}

function ContenidoConLecturas({ data }: { data: DatosDia }) {
  const insets = useSafeAreaInsets();
  const { resuelta, santos, propioSanto } = data;
  const lectura = resuelta.lectura!;
  const cea = resuelta.diaCea;

  // Las citas oficiales se ponen junto a cada sección solo si coinciden con el texto
  // guardado; si no, se avisa arriba y se muestran aparte.
  const difiere = lecturaDifiereDe(lectura, cea);
  const citas = cea?.lecturas && !difiere ? cea.lecturas : null;

  const titulo = lectura.titulo_misa;
  const primera = lectura.primera_lectura;
  const salmo = lectura.salmo;
  const segunda = lectura.segunda_lectura;
  const aleluia = lectura.aleluia;
  const evangelio = lectura.evangelio;
  const comentario = lectura.comentario_papal;

  // Orden: Santo → 1ª → Salmo → 2ª → Aleluya → Evangelio → Comentario (orden del Misal;
  // la RN mostraba la 2ª antes del salmo y no se copia ese error).
  const secciones: Seccion[] = [];
  if (titulo) {
    secciones.push({ chip: null, render: () => <ThemedText style={s.tituloMisa}>{titulo}</ThemedText> });
  }
  if (resuelta.armadas.length > 0) {
    secciones.push({
      chip: null,
      render: () => <ThemedText style={s.avisoArmado}>{TEXTO_ARMADO_MENSAJE}</ThemedText>,
    });
  }
  if (difiere && cea) {
    secciones.push({
      chip: null,
      render: () => <CitasCea dia={cea} aviso={LECTURA_DIFIERE_MENSAJE} />,
    });
  }
  if (santos.length > 0) {
    secciones.push({
      chip: "Santo",
      render: () => <SantoDelDiaSection santos={santos} propioSanto={propioSanto} />,
    });
  }
  if (primera) {
    secciones.push({
      chip: "1ª lectura",
      render: () => (
        <ReadingSection
          label="Primera Lectura"
          referencia={lectura.primera_lectura_ref}
          texto={primera}
          cita={citas?.primera}
        />
      ),
    });
  }
  if (salmo) {
    secciones.push({
      chip: "Salmo",
      render: () => (
        <ReadingSection
          label="Salmo Responsorial"
          texto={compactarVersos(salmo)}
          cita={citas?.salmo ? citaLegible(citas.salmo) : null}
        />
      ),
    });
  }
  if (segunda) {
    secciones.push({
      chip: "2ª lectura",
      render: () => (
        <ReadingSection
          label="Segunda Lectura"
          referencia={lectura.segunda_lectura_ref}
          texto={segunda}
          cita={citas?.segunda}
        />
      ),
    });
  }
  if (aleluia) {
    secciones.push({
      chip: null,
      render: () => <ReadingSection label="Aleluya" texto={compactarVersos(aleluia)} />,
    });
  }
  if (evangelio) {
    secciones.push({
      chip: "Evangelio",
      render: () => (
        <ReadingSection
          label="Evangelio"
          referencia={lectura.evangelio_ref}
          texto={evangelio}
          cita={citas?.evangelio}
        />
      ),
    });
  }
  if (comentario) {
    secciones.push({
      chip: "Comentario",
      render: () => <ReadingSection label="Comentario" texto={comentario} />,
    });
  }

  const pestanas = secciones
    .map((sec, i) => (sec.chip ? { etiqueta: sec.chip, indice: i } : null))
    .filter((p): p is { etiqueta: string; indice: number } => p !== null);

  const scrollRef = useRef<ScrollView>(null);
  const posiciones = useRef<Record<number, number>>({});
  const [activa, setActiva] = useState<number | null>(pestanas[0]?.indice ?? null);

  // Pestaña activa: la última sección que ya pasó por el borde superior; al llegar al
  // final de la lista, la última (una sección corta nunca llega arriba).
  const alScroll = (e: { nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } } }) => {
    const y = e.nativeEvent.contentOffset.y;
    const alFinal = y + e.nativeEvent.layoutMeasurement.height >= e.nativeEvent.contentSize.height - 4;
    let objetivo = pestanas[0]?.indice;
    if (alFinal) {
      objetivo = pestanas[pestanas.length - 1]?.indice;
    } else {
      for (const p of pestanas) {
        const py = posiciones.current[p.indice];
        if (py !== undefined && py <= y + 8) objetivo = p.indice;
      }
    }
    if (objetivo !== undefined) setActiva((prev) => (prev === objetivo ? prev : objetivo));
  };

  const saltarA = (indice: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, (posiciones.current[indice] ?? 0) - 8), animated: true });
  };

  const medirSeccion = (i: number, y: number) => {
    posiciones.current[i] = y;
  };

  return (
    <View style={[sharedStyles.container, { paddingTop: insets.top }]}>
      <ScreenHeader
        title="Evangelio del día"
        subtitle={formatoFecha(lectura.fecha)}
        showBack
        onBack={() => router.back()}
        rightSlot={
          <View style={s.headerRight}>
            <TouchableOpacity onPress={() => compartir(lectura)} style={s.shareBtn}>
              <ThemedText style={{ color: C.gold, fontSize: 20 }}>↗</ThemedText>
            </TouchableOpacity>
            <FavBtn
              favorito={{
                id: `evangelio-${lectura.fecha}`,
                tipo: "evangelio",
                referencia: `Evangelio ${lectura.fecha}`,
                preview: lectura.evangelio?.slice(0, 80) ?? "",
                timestamp: 0,
              }}
            />
          </View>
        }
      />
      {pestanas.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pestanasContenido}>
          {pestanas.map((p) => (
            <TouchableOpacity
              key={p.etiqueta}
              onPress={() => saltarA(p.indice)}
              style={[s.pestana, p.indice === activa && s.pestanaActiva]}
            >
              <ThemedText style={[s.pestanaTexto, p.indice === activa && s.pestanaTextoActiva]}>
                {p.etiqueta}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}
      <ScrollView
        ref={scrollRef}
        onScroll={alScroll}
        scrollEventThrottle={64}
        contentContainerStyle={s.contenido}
        showsVerticalScrollIndicator={false}
      >
        {secciones.map((sec, i) => (
          <View
            key={`${sec.chip ?? "seccion"}-${i}`}
            onLayout={(e) => medirSeccion(i, e.nativeEvent.layout.y)}
          >
            {sec.render()}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function compartir(lectura: Lectura) {
  // Comparte como la RN: título, 1ª lectura, salmo y evangelio.
  const partes: string[] = [];
  if (lectura.titulo_misa) partes.push(lectura.titulo_misa);
  if (lectura.primera_lectura) partes.push(conReferencia(lectura.primera_lectura_ref, lectura.primera_lectura));
  if (lectura.salmo) partes.push(`Salmo:\n${lectura.salmo}`);
  if (lectura.evangelio) partes.push(conReferencia(lectura.evangelio_ref, lectura.evangelio));
  Share.share({ message: partes.filter(Boolean).join("\n\n") });
}

function conReferencia(referencia: string | null, texto: string): string {
  return referencia ? `${referencia}:\n${texto}` : texto;
}

// ─── Santo del día dentro de las lecturas ────────────────────────────────────

function SantoDelDiaSection({
  santos,
  propioSanto,
}: {
  santos: Santo[];
  propioSanto: MisalSantosEntry | null;
}) {
  const santo = santos[0];
  return (
    <View style={s.santoTarjeta}>
      <ThemedText style={s.santoEtiqueta}>Santo del día</ThemedText>
      <ThemedText style={s.santoNombre}>{santo.nombre}</ThemedText>
      {santo.titulo ? <ThemedText style={s.santoTitulo}>{santo.titulo}</ThemedText> : null}
      {santo.biografia.trim() ? <ThemedText style={s.santoBio}>{santo.biografia.trim()}</ThemedText> : null}
      {propioSanto?.colecta ? (
        <>
          <ThemedText style={s.santoEtiqueta}>Oración colecta</ThemedText>
          <ThemedText style={s.santoColecta}>{propioSanto.colecta.trim()}</ThemedText>
        </>
      ) : null}
      <TouchableOpacity onPress={() => router.push(`/santo/${santo.id}`)}>
        <ThemedText style={s.santoVerMas}>Ver más ›</ThemedText>
      </TouchableOpacity>
      {santos.length > 1 ? (
        <>
          <ThemedText style={s.tambienHoy}>También hoy</ThemedText>
          {santos.slice(1).map((otro) => (
            <TouchableOpacity key={otro.id} onPress={() => router.push(`/santo/${otro.id}`)}>
              <ThemedText style={s.santoOtro}>{otro.nombre}</ThemedText>
            </TouchableOpacity>
          ))}
        </>
      ) : null}
    </View>
  );
}

// ─── Estilos ─────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  content: { paddingBottom: S.massive },
  centered: { flex: 1, backgroundColor: C.navy, justifyContent: "center", alignItems: "center", paddingHorizontal: S.xl },
  errorText: { color: C.error, fontSize: 15, textAlign: "center", marginBottom: S.lg },
  reintentarBtn: { backgroundColor: C.gold, borderRadius: R.lg, paddingHorizontal: S.xxl, paddingVertical: 10 },
  reintentarText: { color: C.navy, fontWeight: "700", fontSize: 14 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: S.sm },
  shareBtn: { padding: S.xs },
  tituloMisa: {
    color: C.goldLight,
    fontSize: 20,
    fontWeight: "700",
    marginHorizontal: S.lg,
    marginTop: S.xl,
    marginBottom: S.sm,
  },
  avisoArmado: { color: C.text, fontSize: 13, lineHeight: 19, marginHorizontal: S.lg, marginTop: S.xs },
  pestanasContenido: { paddingHorizontal: S.lg, paddingVertical: S.sm, gap: S.sm },
  pestana: {
    borderRadius: R.full,
    borderWidth: 1,
    borderColor: C.navyLight,
    backgroundColor: C.navy,
    paddingHorizontal: S.lg,
    paddingVertical: 10,
  },
  pestanaActiva: {
    backgroundColor: "rgba(201, 168, 76, 0.16)",
    borderColor: C.goldDim,
  },
  pestanaTexto: { color: C.muted, fontSize: 13, fontWeight: "500" },
  pestanaTextoActiva: { color: C.gold, fontWeight: "700" },
  contenido: { paddingBottom: S.massive },
  // Sin lecturas
  sinLecturas: { alignItems: "center", paddingHorizontal: S.xl },
  sinTitulo: { color: C.goldLight, fontSize: 20, fontWeight: "700", lineHeight: 28, textAlign: "center", marginTop: S.xxl },
  sinFila: { flexDirection: "row", alignItems: "center", marginTop: S.sm, marginBottom: S.xxl },
  sinPunto: { width: 10, height: 10, borderRadius: 5, marginRight: S.sm },
  sinLinea: { color: C.muted, fontSize: 13 },
  sinMensaje: { color: C.text, fontSize: 15, lineHeight: 23, textAlign: "center", marginTop: S.lg, marginBottom: S.xxl },
  botonBiblia: { backgroundColor: C.gold, borderRadius: R.lg, paddingHorizontal: S.xxl, paddingVertical: 10 },
  botonTexto: { color: C.navy, fontWeight: "700", fontSize: 14 },
  // Santo del día
  santoTarjeta: {
    backgroundColor: C.navyMid,
    borderRadius: R.xl,
    borderWidth: 1,
    borderColor: C.goldDim,
    paddingHorizontal: S.xl,
    paddingVertical: S.xl,
    marginHorizontal: S.lg,
    marginTop: S.lg,
    alignItems: "center",
    alignSelf: "stretch",
  },
  santoEtiqueta: { color: C.gold, fontSize: 12, fontWeight: "700", letterSpacing: 1.2 },
  santoNombre: { color: C.text, fontSize: 20, fontWeight: "700", textAlign: "center", marginTop: S.sm },
  santoTitulo: { color: C.muted, fontStyle: "italic", fontSize: 13, textAlign: "center", marginTop: S.xs },
  santoBio: { color: C.text, fontSize: 15, lineHeight: 23, textAlign: "center", marginTop: S.md },
  santoColecta: { color: C.text, fontSize: 15, lineHeight: 23, textAlign: "center", marginTop: S.sm, marginBottom: S.xs },
  santoVerMas: { color: C.gold, fontWeight: "700", fontSize: 14, marginTop: S.md, paddingHorizontal: S.lg, paddingVertical: S.md },
  tambienHoy: { color: C.gold, fontSize: 12, fontWeight: "700", marginTop: S.sm },
  santoOtro: { color: C.text, fontSize: 14, paddingHorizontal: S.md, paddingVertical: S.sm, textAlign: "center" },
});
