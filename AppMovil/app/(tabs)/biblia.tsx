import ScreenHeader from "@/components/ui/screen-header";
import LibroCard from "@/components/ui/libro-card";
import Buscador from "@/components/ui/buscador";
import { ThemedText } from "@/components/themed-text";
import { C } from "@/constants/theme";
import { S } from '@/constants/spacing';
import { R } from '@/constants/radius';
import { sharedStyles } from '@/constants/shared-styles';
import { useSQLiteContext } from "expo-sqlite";
import { tabBarScrollY } from "@/utils/scroll-state";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, BackHandler, ImageBackground, Modal, Share, StatusBar,
  StyleSheet, TextInput, TouchableOpacity, View,
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { getLibros, getCapitulos, getVersiculos, searchBiblia, type BibliaVersion } from "@/db/db";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  agruparConsecutivos,
  favoritoQueCubre,
  formatearReferencia,
  getFavoritos,
  guardarFavoritoBiblico,
} from "@/data/favoritos";
import { normalizarLibro } from "@/constants/libros";
import { GRUPOS_BIBLIA } from "@/constants/bible-sections";
import type { Book, Chapter, Verse } from "@/types";

type Nivel = "libros" | "capitulos" | "versiculos";
type Filtro = "Antiguo" | "Nuevo" | "Todos";

const handleScroll = (e: { nativeEvent: { contentOffset: { y: number } } }) => {
  tabBarScrollY.setValue(e.nativeEvent.contentOffset.y);
};

const BIBLIA_VERSION_KEY = "biblia_version";

const BIBLE_VERSION_LABELS: Record<BibliaVersion, string> = {
  pueblo: "Pueblo de Dios",
  navarra: "Navarra",
};

export default function BibliaScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ libro?: string; capitulo?: string }>();

  const [version, setVersionState] = useState<BibliaVersion>("pueblo");
  const [nivel, setNivel] = useState<Nivel>("libros");
  const [libroActual, setLibroActual] = useState<Book | null>(null);
  const [capActual, setCapActual] = useState<number | null>(null);

  const [libros, setLibros] = useState<Book[]>([]);
  const [capitulos, setCapitulos] = useState<Chapter[]>([]);
  const [versiculos, setVersiculos] = useState<Verse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("Todos");
  const [favs, setFavs] = useState<Set<number>>(new Set());
  const [favColors, setFavColors] = useState<Record<number, string>>({});
  const [modoSeleccion, setModoSeleccion] = useState(false);
  const [seleccionados, setSeleccionados] = useState<Set<number>>(new Set());
  const [colorSeleccion, setColorSeleccion] = useState("#E8C97A");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Verse[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(BIBLIA_VERSION_KEY);
      if (saved === "pueblo" || saved === "navarra") setVersionState(saved);
    })();
  }, []);

  const setVersion = useCallback((v: BibliaVersion) => {
    setVersionState(v);
    AsyncStorage.setItem(BIBLIA_VERSION_KEY, v).catch(() => {});
  }, []);

  // Si la traducción se cambió desde Favoritos, al volver a esta pestaña
  // se sincroniza la preferencia y se recarga el capítulo abierto.
  useFocusEffect(
    useCallback(() => {
      let activo = true;

      (async () => {
        const guardada = await AsyncStorage.getItem(BIBLIA_VERSION_KEY);
        if (!activo) return;
        if (guardada !== "pueblo" && guardada !== "navarra") return;
        if (guardada === version) return;

        setVersionState(guardada);

        if (nivel === "versiculos" && libroActual && capActual != null) {
          const datos = await getVersiculos(
            db,
            libroActual.libro,
            capActual,
            guardada,
          );
          if (activo) setVersiculos(datos);
        }
      })().catch((e: unknown) => {
        if (activo) {
          console.warn(
            '[biblia] sincronizar traducción error:',
            e instanceof Error ? e.message : e,
          );
        }
      });

      return () => { activo = false; };
    }, [version, nivel, libroActual, capActual, db]),
  );

  const handleSearch = useCallback(async (q: string) => {
    if (!q.trim()) { setSearchResults([]); setSearchError(null); setSearching(false); return; }
    setSearching(true); setSearchError(null);
    try {
      const termino = q.trim().split(/\s+/).filter(Boolean).map(w => `"${w}"`).join(' ');
      const rows = await searchBiblia(db, termino, version);
      setSearchResults(rows);
      if (rows.length === 0) setSearchError("Sin resultados.");
    } catch (e: unknown) {
      setSearchError(`Error: ${e instanceof Error ? e.message : String(e)}`);
    }
    setSearching(false);
  }, [db, version]);

  const clearSearch = () => {
    setSearchQuery(""); setSearchResults([]); setSearchError(null); setSearching(false);
  };

  useEffect(() => {
    (async () => {
      setLoading(true); setError(null);
      try { setLibros(await getLibros(db, version)); }
      catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); }
      finally { setLoading(false); }
    })();
  }, [db, version]);

  const cargarCapitulos = useCallback(async (libro: string) => {
    setLoading(true); setError(null);
    try { setCapitulos(await getCapitulos(db, libro, version)); }
    catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [db, version]);

  const cargarVersiculos = useCallback(async (libro: string, cap: number) => {
    setLoading(true); setError(null);
    try { setVersiculos(await getVersiculos(db, libro, cap, version)); }
    catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [db, version]);

  // Deep link desde Favoritos: /biblia?libro=Lucas&capitulo=20
  useEffect(() => {
    if (!params.libro || !params.capitulo) return;
    const nombre = normalizarLibro(String(params.libro));
    const cap = Number(params.capitulo);
    if (!nombre || !Number.isInteger(cap) || cap < 1) return;

    let cancelado = false;

    (async () => {
      const datos = await getVersiculos(db, nombre, cap, version);
      if (cancelado) return;

      const encontrado = libros.find((l) => l.libro === nombre);
      setLibroActual({
        libro: nombre,
        testamento:
          (datos[0]?.testamento as "Antiguo" | "Nuevo" | undefined) ??
          encontrado?.testamento ??
          "Antiguo",
      });
      setCapActual(cap);
      setVersiculos(datos);
      setNivel("versiculos");
      setError(null);
      router.setParams({ libro: undefined, capitulo: undefined });
    })().catch((e: unknown) => {
      if (!cancelado) setError(e instanceof Error ? e.message : String(e));
    });

    return () => { cancelado = true; };
  }, [params.libro, params.capitulo, libros, db, version]);

  // Al enfocar la pestaña (o cambiar de capítulo/versión) se refrescan los
  // corazones, para reflejar también los favoritos borrados desde Favoritos.
  useFocusEffect(
    useCallback(() => {
      let activo = true;

      (async () => {
        const all = await getFavoritos();
        if (!activo) return;

        const libro = versiculos[0]?.libro;
        const cap = versiculos[0]?.capitulo;
        const s = new Set<number>();
        const colors: Record<number, string> = {};

        if (libro && cap != null) {
          for (const v of versiculos) {
            const f = favoritoQueCubre(all, libro, cap, v.versiculo);
            if (f) {
              s.add(v.id);
              if (f.color) colors[v.id] = f.color;
            }
          }
        }

        setFavs(s);
        setFavColors(colors);
      })().catch((e: unknown) => {
        console.warn('[biblia] favoritos error:', e instanceof Error ? e.message : e);
      });

      return () => { activo = false; };
    }, [versiculos]),
  );

  const cancelarSeleccion = useCallback(() => {
    setModoSeleccion(false);
    setSeleccionados(new Set());
  }, []);

  // Botón atrás de Android: sale del modo selección, no de la pantalla.
  useEffect(() => {
    if (!modoSeleccion) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      cancelarSeleccion();
      return true;
    });
    return () => sub.remove();
  }, [modoSeleccion, cancelarSeleccion]);

  const alternarSeleccion = useCallback((v: Verse) => {
    setSeleccionados((prev) => {
      const s = new Set(prev);
      if (s.has(v.versiculo)) s.delete(v.versiculo);
      else s.add(v.versiculo);
      return s;
    });
  }, []);

  const handleLongPress = useCallback((v: Verse) => {
    if (modoSeleccion) { alternarSeleccion(v); return; }
    setModoSeleccion(true);
    setSeleccionados(new Set([v.versiculo]));
    setColorSeleccion("#E8C97A");
  }, [modoSeleccion, alternarSeleccion]);

  const handlePress = useCallback((v: Verse) => {
    if (modoSeleccion) alternarSeleccion(v);
  }, [modoSeleccion, alternarSeleccion]);

  const pickColor = useCallback((color: string) => {
    setColorSeleccion(color);
    setPickerOpen(false);
  }, []);

  const guardarSeleccion = useCallback(async () => {
    const libro = versiculos[0]?.libro;
    const cap = versiculos[0]?.capitulo;
    if (!libro || cap == null || seleccionados.size === 0) return;

    const elegidos = versiculos.filter((v) => seleccionados.has(v.versiculo));
    const preview = elegidos.map((v) => v.texto).join(" ").slice(0, 160);

    try {
      const guardado = await guardarFavoritoBiblico({
        libro,
        capitulo: cap,
        versiculos: [...seleccionados],
        preview,
        color: colorSeleccion,
      });
      cancelarSeleccion();
      // Refleja el guardado al instante, sin esperar otra lectura.
      const ids = new Set(elegidos.map((v) => v.id));
      setFavs((prev) => new Set([...prev, ...ids]));
      setFavColors((prev) => {
        const n = { ...prev };
        for (const v of elegidos) n[v.id] = colorSeleccion;
        return n;
      });
      if (guardado) {
        setAviso(`Guardado: ${guardado.referencia}`);
        setTimeout(() => setAviso(null), 2200);
      }
    } catch (e: unknown) {
      console.warn('[biblia] guardar favorito error:', e instanceof Error ? e.message : e);
    }
  }, [versiculos, seleccionados, colorSeleccion, cancelarSeleccion]);

  const seleccionarLibro = (libro: Book) => {
    setLibroActual(libro); cargarCapitulos(libro.libro); setNivel("capitulos");
  };
  const seleccionarCapitulo = (cap: number) => {
    setCapActual(cap); cargarVersiculos(libroActual!.libro, cap); setNivel("versiculos");
  };
  const volver = () => {
    if (modoSeleccion) { cancelarSeleccion(); return; }
    if (searchResults.length > 0 || searching || searchError) { clearSearch(); return; }
    if (nivel === "versiculos") { setNivel("capitulos"); setCapActual(null); }
    else if (nivel === "capitulos") { setNivel("libros"); setLibroActual(null); }
  };

  const gruposFiltrados = filtro === "Todos"
    ? GRUPOS_BIBLIA
    : GRUPOS_BIBLIA.filter((g) => g.testamento === filtro);

  const antiguos = libros.filter((b) => b.testamento === "Antiguo").length;
  const nuevos = libros.filter((b) => b.testamento === "Nuevo").length;

  const renderHeader = () => {
    if (nivel === "libros") {
      const imgSrc = filtro === "Nuevo"
        ? require("@/assets/images/biblia-nuevo.jpg")
        : require("@/assets/images/biblia-antiguo.jpg");

      return (
        <ImageBackground source={imgSrc} style={s.heroImg} resizeMode="cover">
          <View style={s.heroOverlay}>
            <ThemedText style={s.heroSuper}>✝ BIBLIA {BIBLE_VERSION_LABELS[version].toUpperCase()}</ThemedText>
            <ThemedText style={s.heroTitle}>La Sagrada Escritura</ThemedText>
            <ThemedText style={s.heroSub}>{antiguos + nuevos} Libros</ThemedText>
          </View>
        </ImageBackground>
      );
    }

    return (
      <ScreenHeader
        superLabel={`✝ BIBLIA ${BIBLE_VERSION_LABELS[version].toUpperCase()}`}
        title={nivel === "capitulos" ? (libroActual?.libro ?? "") : `${libroActual?.libro ?? ""} ${capActual ?? ""}`}
        subtitle={nivel === "capitulos" ? `${libroActual?.testamento} Testamento` : `${libroActual?.libro ?? ""} › Cap. ${capActual ?? ""}`}
        showBack
        onBack={volver}
        rightSlot={<View style={{ width: 40 }} />}
      />
    );
  };

  const irAVersiculo = (v: Verse) => {
    setLibroActual({ libro: v.libro, testamento: v.testamento as 'Antiguo' | 'Nuevo' });
    setCapActual(v.capitulo);
    cargarVersiculos(v.libro, v.capitulo);
    setNivel("versiculos");
    clearSearch();
  };

  if (loading) return (
    <View style={s.center}>
      <ActivityIndicator size="large" color={C.gold} />
      <ThemedText style={s.muted}>Cargando…</ThemedText>
    </View>
  );

  if (error) return (
    <View style={s.center}>
      <ThemedText style={s.errorText}>{error}</ThemedText>
    </View>
  );

  if (searchResults.length > 0 || searching || searchError) {
    return (
      <SafeAreaView style={sharedStyles.container}>
        <StatusBar barStyle="light-content" backgroundColor={C.navy} />
        <ScreenHeader title="Buscar en la Biblia" showBack onBack={volver} superLabel="✝ IGLESIA DIGITAL" />
        <Buscador
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmit={() => handleSearch(searchQuery)}
          onClear={clearSearch}
          placeholder="Buscá palabras…"
          inputRef={inputRef}
        />
        {searching ? (
          <View style={s.center}><ActivityIndicator size="large" color={C.gold} /></View>
        ) : (
          <FlashList
            data={searchResults}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={s.list}
            showsVerticalScrollIndicator={false}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            renderItem={({ item }) => (
              <TouchableOpacity style={s.resultRow} onPress={() => irAVersiculo(item)} activeOpacity={0.75}>
                <View style={s.resultRef}>
                  <ThemedText style={s.resultRefText}>{item.libro} {item.capitulo}:{item.versiculo}</ThemedText>
                </View>
                <ThemedText style={s.resultTexto} numberOfLines={2}>{item.texto}</ThemedText>
              </TouchableOpacity>
            )}
            ListEmptyComponent={searchError ? <ThemedText style={s.emptyText}>{searchError}</ThemedText> : null}
          />
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={sharedStyles.container}>
      <StatusBar barStyle="light-content" backgroundColor={C.navy} />

      {nivel !== "libros" && renderHeader()}

      {nivel === "libros" && (
        <FlashList
          key={filtro}
          data={gruposFiltrados}
          keyExtractor={(item) => item.nombre}
          contentContainerStyle={s.gridContainer}
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll} scrollEventThrottle={16}
          ListHeaderComponent={
            <View>
              {renderHeader()}
              <Buscador
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmit={() => handleSearch(searchQuery)}
                onClear={clearSearch}
                placeholder="Buscá en la Biblia…"
                inputRef={inputRef}
              />
              <View style={s.pillRow}>
                {(["Antiguo", "Nuevo", "Todos"] as Filtro[]).map((f) => {
                  const count = f === "Antiguo" ? antiguos : f === "Nuevo" ? nuevos : antiguos + nuevos;
                  const label = f === "Todos" ? `Todos (${count})` : `${f} (${count})`;
                  const active = filtro === f;
                  return (
                    <TouchableOpacity
                      key={f}
                      style={[s.pill, active && s.pillActive]}
                      onPress={() => setFiltro(f)}
                      activeOpacity={0.7}
                      accessibilityLabel={f}
                    >
                      <ThemedText style={[s.pillText, active && s.pillTextActive]}>{label}</ThemedText>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <ThemedText style={s.deutNote}>† deuterocanónico</ThemedText>
              <View style={s.pillRow}>
                {(["pueblo", "navarra"] as BibliaVersion[]).map((v) => {
                  const active = version === v;
                  return (
                    <TouchableOpacity
                      key={v}
                      style={[s.pill, active && s.pillActive]}
                      onPress={() => setVersion(v)}
                      activeOpacity={0.7}
                    >
                      <ThemedText style={[s.pillText, active && s.pillTextActive]}>{BIBLE_VERSION_LABELS[v]}</ThemedText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <View>
              <View style={s.grupoHeader}>
                <ThemedText style={s.grupoTitulo}>{item.nombre}</ThemedText>
                <ThemedText style={s.grupoCount}>{item.libros.length} libros</ThemedText>
              </View>
              <View style={s.grupoGrid}>
                {item.libros.map((l) => (
                  <View key={l.libro} style={s.grupoCol}>
                    <LibroCard
                      item={{ libro: l.libro, testamento: item.testamento }}
                      deuterocanonico={l.deuterocanonico}
                      onPress={() => seleccionarLibro({ libro: l.libro, testamento: item.testamento })}
                    />
                  </View>
                ))}
              </View>
            </View>
          )}
        />
      )}

      {nivel === "capitulos" && (
        <FlashList data={capitulos} keyExtractor={(item) => String(item.capitulo)} numColumns={5}
          contentContainerStyle={s.capGrid} showsVerticalScrollIndicator={false}
          onScroll={handleScroll} scrollEventThrottle={16}
          renderItem={({ item }) => (
            <TouchableOpacity style={s.capCard} onPress={() => seleccionarCapitulo(item.capitulo)} activeOpacity={0.75}>
              <ThemedText style={s.capNum}>{item.capitulo}</ThemedText>
            </TouchableOpacity>
          )}
        />
      )}

      {nivel === "versiculos" && (
        <>
          <FlashList
            data={versiculos}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={[s.list, modoSeleccion && s.listConBarra]}
            showsVerticalScrollIndicator={false}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            onScroll={handleScroll} scrollEventThrottle={16}
            renderItem={({ item }) => {
              const color = favColors[item.id];
              const seleccionado = seleccionados.has(item.versiculo);
              return (
                <TouchableOpacity
                  style={[
                    s.versRow,
                    color ? { backgroundColor: color + '30', borderRadius: R.sm } : undefined,
                    seleccionado ? s.versRowSelected : undefined,
                  ]}
                  onPress={() => handlePress(item)}
                  onLongPress={() => handleLongPress(item)}
                  activeOpacity={0.85}
                  delayLongPress={400}
                  accessibilityLabel={`${item.libro} ${item.capitulo}:${item.versiculo}`}
                >
                  <ThemedText style={s.versNum}>{item.versiculo}</ThemedText>
                  <ThemedText style={s.versTexto}>{item.texto}</ThemedText>
                  <TouchableOpacity onPress={() => Share.share({ message: `${item.libro} ${item.capitulo}:${item.versiculo}\n${item.texto}` })} style={s.shareBtn}>
                    <ThemedText style={s.shareIcon}>↗</ThemedText>
                  </TouchableOpacity>
                  <ThemedText style={[s.versFav, color ? { color } : undefined]}>{favs.has(item.id) ? "♥" : ""}</ThemedText>
                </TouchableOpacity>
              );
            }}
          />

          {aviso ? (
            <View style={s.avisoPill} pointerEvents="none">
              <ThemedText style={s.avisoText}>✓ {aviso}</ThemedText>
            </View>
          ) : null}

          {modoSeleccion ? (
            <View style={s.selBar}>
              <View style={s.selInfo}>
                <ThemedText style={s.selCount}>
                  {seleccionados.size} {seleccionados.size === 1 ? "versículo" : "versículos"}
                </ThemedText>
                <ThemedText style={s.selRef} numberOfLines={1}>
                  {formatearReferencia(
                    versiculos[0]?.libro ?? "",
                    versiculos[0]?.capitulo ?? 0,
                    agruparConsecutivos([...seleccionados]),
                  )}
                </ThemedText>
              </View>
              <TouchableOpacity
                style={[s.selColorBtn, { backgroundColor: colorSeleccion }]}
                onPress={() => setPickerOpen(true)}
                accessibilityLabel="Color del favorito"
              />
              <TouchableOpacity style={s.selCancel} onPress={cancelarSeleccion}>
                <ThemedText style={s.selCancelText}>Cancelar</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity style={s.selSave} onPress={guardarSeleccion}>
                <ThemedText style={s.selSaveText}>Guardar</ThemedText>
              </TouchableOpacity>
            </View>
          ) : null}
        </>
      )}

      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <TouchableOpacity style={s.pickerOverlay} activeOpacity={1} onPress={() => setPickerOpen(false)}>
          <View style={s.pickerModal} onStartShouldSetResponder={() => true}>
            <ThemedText style={s.pickerTitle}>Color del favorito</ThemedText>
            <View style={s.pickerRow}>
              {['#E8C97A', '#4CAF50', '#7B3FAF', '#2196F3', '#E07070', '#FF9800'].map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[s.pickerSwatch, { backgroundColor: c }, colorSeleccion === c && s.pickerSwatchActive]}
                  onPress={() => pickColor(c)}
                />
              ))}
              <TouchableOpacity style={s.pickerSwatch} onPress={() => setPickerOpen(false)}>
                <ThemedText style={s.pickerCancel}>✕</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: S.md },
  muted: { color: C.muted, fontSize: 14 },
  errorText: { color: "#E07070", fontSize: 14, textAlign: "center", padding: S.xl },

  heroImg: { width: "100%", height: 220 },
  heroOverlay: {
    flex: 1, backgroundColor: "rgba(13,27,42,0.65)",
    justifyContent: "center", alignItems: "center", paddingHorizontal: S.xl,
  },
  heroSuper: { color: C.gold, fontSize: 10, letterSpacing: 2, fontWeight: "600", marginBottom: S.sm },
  heroTitle: { color: C.text, fontSize: 26, fontWeight: "700", textAlign: "center" },
  heroSub: { color: C.muted, fontSize: 14, marginTop: 6 },

  pillRow: { flexDirection: "row", gap: S.sm, paddingHorizontal: S.md, paddingVertical: S.md },
  pill: {
    flex: 1, paddingVertical: S.sm, borderRadius: R.xxl,
    borderWidth: 1, borderColor: C.goldDim,
    alignItems: "center",
  },
  pillActive: { backgroundColor: C.gold, borderColor: C.gold },
  pillText: { color: C.gold, fontSize: 13, fontWeight: "600" },
  pillTextActive: { color: C.navy },

  gridContainer: { paddingHorizontal: S.sm, paddingBottom: S.xxl },

  grupoHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: S.md,
    paddingTop: S.lg,
    paddingBottom: S.xs,
  },
  grupoTitulo: { color: C.gold, fontSize: 16, fontWeight: "800", letterSpacing: 0.5 },
  grupoCount: { color: C.muted, fontSize: 12 },
  grupoGrid: { flexDirection: "row", flexWrap: "wrap" },
  grupoCol: { width: "50%" },
  deutNote: { color: C.muted, fontSize: 11, paddingHorizontal: S.md, marginBottom: S.xs },

  list: { padding: S.md },
  listConBarra: { paddingBottom: 160 },
  capGrid: { padding: S.md },
  capCard: { flex: 1, margin: 5, backgroundColor: C.navyMid, borderRadius: R.md, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.goldDim, paddingVertical: 10, paddingHorizontal: 6, minHeight: 48 },
  capNum: { color: C.goldLight, fontSize: 15, fontWeight: "700" },
  versRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  versNum: { color: C.gold, fontSize: 13, fontWeight: "700", minWidth: 28, paddingTop: 2, textAlign: "right" },
  versTexto: { flex: 1, color: C.text, fontSize: 15, lineHeight: 24 },
  shareBtn: { paddingHorizontal: S.xs },
  shareIcon: { color: C.muted, fontSize: 16 },
  versFav: { color: C.error, fontSize: 16, minWidth: 20, textAlign: "center", paddingTop: 2 },
  versRowSelected: {
    backgroundColor: "rgba(201,168,76,0.18)",
    borderRadius: R.sm,
    borderLeftWidth: 3,
    borderLeftColor: C.gold,
    paddingLeft: S.sm,
    marginLeft: -S.sm,
  },

  selBar: {
    position: "absolute", left: S.md, right: S.md, bottom: 82,
    flexDirection: "row", alignItems: "center", gap: S.sm,
    backgroundColor: C.navyLight, borderRadius: R.xl,
    borderWidth: 1, borderColor: C.gold, padding: S.md,
    shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 }, elevation: 8,
  },
  selInfo: { flex: 1 },
  selCount: { color: C.text, fontSize: 14, fontWeight: "700" },
  selRef: { color: C.muted, fontSize: 11, marginTop: 2 },
  selColorBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: C.text },
  selCancel: { paddingHorizontal: S.xs, paddingVertical: S.sm },
  selCancelText: { color: C.muted, fontSize: 12, fontWeight: "600" },
  selSave: { backgroundColor: C.gold, borderRadius: R.lg, paddingHorizontal: S.md, paddingVertical: S.sm },
  selSaveText: { color: C.navy, fontSize: 13, fontWeight: "800" },

  avisoPill: {
    position: "absolute", bottom: 150, alignSelf: "center",
    backgroundColor: C.gold, borderRadius: R.xxl,
    paddingHorizontal: S.lg, paddingVertical: S.sm,
  },
  avisoText: { color: C.navy, fontSize: 12, fontWeight: "700" },

  pickerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: S.xl },
  pickerModal: { backgroundColor: C.navyLight, borderRadius: R.xl, padding: S.xl },
  pickerTitle: { color: C.text, fontSize: 16, fontWeight: '700', marginBottom: S.lg, textAlign: 'center' },
  pickerRow: { flexDirection: 'row', gap: S.md, justifyContent: 'center', flexWrap: 'wrap' },
  pickerSwatch: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pickerSwatchActive: { borderWidth: 3, borderColor: C.text },
  pickerCancel: { color: C.muted, fontSize: 18 },

  resultRow: { paddingVertical: S.sm, paddingHorizontal: S.md, gap: S.xs },
  resultRef: { alignSelf: "flex-start", backgroundColor: C.goldDim, borderRadius: R.sm, paddingHorizontal: 10, paddingVertical: 3 },
  resultRefText: { color: C.goldLight, fontSize: 12, fontWeight: "700" },
  resultTexto: { color: C.text, fontSize: 14, lineHeight: 20, marginTop: S.xs },
  emptyText: { color: C.muted, fontSize: 14, textAlign: "center", paddingVertical: S.huge },
});
