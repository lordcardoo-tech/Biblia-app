import { C } from "@/constants/theme";
import { S } from '@/constants/spacing';
import { R } from '@/constants/radius';
import { sharedStyles } from '@/constants/shared-styles';
import { ThemedText } from "@/components/themed-text";
import ScreenHeader from "@/components/ui/screen-header";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { getFavoritos, removeFavorito, updateFavorito, type Favorito } from "@/data/favoritos";
import { getTags, addTag, type Tag } from "@/data/tags";
import { leerFavorito, textoPlano, type LecturaFavorito } from "@/data/lectura-favoritos";
import { useTraduccion } from "@/hooks/use-traduccion";
import { LIBROS, type LibroCanonico } from "@/constants/libros";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Modal, ScrollView, StyleSheet, TextInput, TouchableOpacity, View,
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const COLORS = [
  { label: 'Oro', value: '#C9A84C' },
  { label: 'Verde', value: '#4CAF50' },
  { label: 'Púrpura', value: '#7B3FAF' },
  { label: 'Azul', value: '#2196F3' },
  { label: 'Rojo', value: '#E07070' },
  { label: 'Naranja', value: '#FF9800' },
] as const;

type FlatItem =
  | { kind: 'tag'; tag: Tag; count: number }
  | { kind: 'untagged'; count: number }
  | { kind: 'fav'; fav: Favorito };

export default function FavoritosScreen() {
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const { traduccion, setTraduccion, traducciones } = useTraduccion();

  const [favs, setFavs] = useState<Favorito[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [lecturas, setLecturas] = useState<Record<string, LecturaFavorito>>({});
  const [filtroLibro, setFiltroLibro] = useState<LibroCanonico | null>(null);
  const [detailFav, setDetailFav] = useState<Favorito | null>(null);
  const [editFav, setEditFav] = useState<Favorito | null>(null);
  const [editNotas, setEditNotas] = useState("");
  const [editTag, setEditTag] = useState<string | null>(null);
  const [editColor, setEditColor] = useState<string | undefined>(undefined);
  const [newTagLabel, setNewTagLabel] = useState("");

  const cargar = useCallback(async () => {
    const [f, t] = await Promise.all([getFavoritos(), getTags()]);
    setFavs(f);
    setTags(t);
  }, []);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  // Texto de cada favorito bíblico en la traducción activa.
  useEffect(() => {
    let cancelado = false;

    (async () => {
      const biblicos = favs.filter(
        (f) => f.tipo === "biblia" && f.libro && f.capitulo != null && f.tramos?.length,
      );

      const pares = await Promise.all(
        biblicos.map(async (f) => {
          const lectura = await leerFavorito(db, f, traduccion.codigo);
          return [f.id, lectura] as const;
        }),
      );
      if (cancelado) return;

      const nuevas: Record<string, LecturaFavorito> = {};
      for (const [id, lectura] of pares) {
        if (lectura) nuevas[id] = lectura;
      }
      setLecturas(nuevas);
    })().catch((e: unknown) => {
      if (!cancelado) {
        console.warn('[fav] lectura error:', e instanceof Error ? e.message : e);
      }
    });

    return () => { cancelado = true; };
  }, [db, favs, traduccion.codigo]);

  const librosConFavoritos = useMemo(() => {
    const conFavoritos = new Set(
      favs.filter((f) => f.tipo === "biblia" && f.libro).map((f) => f.libro!),
    );
    return LIBROS.filter((libro) => conFavoritos.has(libro));
  }, [favs]);

  // Si el libro filtrado se quedó sin favoritos, vuelve a "Todos" sin effect.
  const filtroActivo =
    filtroLibro && librosConFavoritos.includes(filtroLibro) ? filtroLibro : null;

  const lecturaDe = (f: Favorito): LecturaFavorito | undefined => {
    const lectura = lecturas[f.id];
    return lectura?.traduccion.codigo === traduccion.codigo ? lectura : undefined;
  };

  const visibles = useMemo(
    () =>
      filtroActivo
        ? favs.filter((f) => f.tipo === "biblia" && f.libro === filtroActivo)
        : favs,
    [favs, filtroActivo],
  );

  const openEdit = (f: Favorito) => {
    setEditFav(f);
    setEditNotas(f.notas ?? "");
    setEditTag(f.tags?.[0] ?? null);
    setEditColor(f.color);
  };

  const saveEdit = async () => {
    if (!editFav) return;
    try {
      const tags = editTag ? [editTag] : [];
      await updateFavorito(editFav.id, { notas: editNotas || undefined, tags, color: editColor });
      setEditFav(null);
      await cargar();
    } catch (e: unknown) {
      console.warn('[fav] save edit error:', e instanceof Error ? e.message : e);
    }
  };

  const createTagAndAssign = async () => {
    const label = newTagLabel.trim();
    if (!label) return;
    try {
      const tag = await addTag(label, '#C9A84C');
      setTags(await getTags());
      setEditTag(tag.id);
      setNewTagLabel("");
    } catch (e: unknown) {
      console.warn('[tag] create error:', e instanceof Error ? e.message : e);
    }
  };

  const editarDesdeDetalle = () => {
    if (!detailFav) return;
    const f = detailFav;
    setDetailFav(null);
    openEdit(f);
  };

  const irAlCapitulo = () => {
    if (!detailFav?.libro || detailFav.capitulo == null) return;
    const { libro, capitulo } = detailFav;
    setDetailFav(null);
    router.navigate({
      pathname: "/biblia",
      params: { libro, capitulo: String(capitulo) },
    });
  };

  const eliminarDetalle = () => {
    if (!detailFav) return;
    const fav = detailFav;
    Alert.alert(
      "Eliminar favorito",
      `¿Eliminar ${fav.referencia}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            await removeFavorito(fav.id);
            setDetailFav(null);
            await cargar();
          },
        },
      ],
    );
  };

  const grouped: FlatItem[] = [];
  const tagMap = new Map(tags.map((t) => [t.id, t]));
  const tagged = new Map<string, Favorito[]>();
  const untagged: Favorito[] = [];

  for (const f of visibles) {
    if (f.tags?.length && tagMap.has(f.tags[0])) {
      const t = f.tags[0];
      if (!tagged.has(t)) tagged.set(t, []);
      tagged.get(t)!.push(f);
    } else {
      untagged.push(f);
    }
  }

  for (const [tid, items] of tagged) {
    const tag = tagMap.get(tid)!;
    grouped.push({ kind: 'tag', tag, count: items.length });
    for (const f of items) grouped.push({ kind: 'fav', fav: f });
  }
  if (untagged.length > 0) {
    grouped.push({ kind: 'untagged', count: untagged.length });
    for (const f of untagged) grouped.push({ kind: 'fav', fav: f });
  }

  const lecturaDetalle = detailFav ? lecturaDe(detailFav) : undefined;

  return (
    <View style={[sharedStyles.container, { paddingTop: insets.top }]}>
      <ScreenHeader title="Favoritos" showBack onBack={() => router.back()} />

      <FlashList
        data={grouped}
        keyExtractor={(item) => item.kind === 'fav' ? `fav-${item.fav.id}` : `hdr-${item.kind === 'tag' ? item.tag.id : 'untagged'}`}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <ThemedText style={styles.filtroLabel}>Traducción</ThemedText>
            <View style={styles.chipRow}>
              {traducciones.map((t) => {
                const activa = traduccion.codigo === t.codigo;
                return (
                  <TouchableOpacity
                    key={t.codigo}
                    style={[styles.chip, activa && styles.chipActive]}
                    onPress={() => setTraduccion(t.codigo)}
                    activeOpacity={0.75}
                  >
                    <ThemedText style={[styles.chipText, activa && styles.chipTextActive]}>
                      {t.nombre}
                    </ThemedText>
                  </TouchableOpacity>
                );
              })}
            </View>
            <ThemedText style={styles.headerHint}>
              El texto de todas las tarjetas se lee en la traducción elegida.
            </ThemedText>

            {librosConFavoritos.length > 0 ? (
              <>
                <ThemedText style={[styles.filtroLabel, { marginTop: S.lg }]}>Libro</ThemedText>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipScroll}
                >
                  <TouchableOpacity
                    style={[styles.chipSmall, filtroActivo === null && styles.chipActive]}
                    onPress={() => setFiltroLibro(null)}
                  >
                    <ThemedText style={[styles.chipSmallText, filtroActivo === null && styles.chipTextActive]}>
                      Todos
                    </ThemedText>
                  </TouchableOpacity>
                  {librosConFavoritos.map((libro) => {
                    const activo = filtroActivo === libro;
                    return (
                      <TouchableOpacity
                        key={libro}
                        style={[styles.chipSmall, activo && styles.chipActive]}
                        onPress={() => setFiltroLibro(activo ? null : libro)}
                      >
                        <ThemedText style={[styles.chipSmallText, activo && styles.chipTextActive]}>
                          {libro}
                        </ThemedText>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <ThemedText style={styles.empty}>
            {filtroActivo
              ? `No hay favoritos de ${filtroActivo}`
              : "Sin favoritos todavía"}
          </ThemedText>
        }
        renderItem={({ item }) => {
          if (item.kind === 'tag') {
            return (
              <View style={styles.tagHeader}>
                <View style={[styles.tagDot, { backgroundColor: item.tag.color }]} />
                <ThemedText style={styles.tagLabel}>{item.tag.label}</ThemedText>
                <ThemedText style={styles.tagCount}>{item.count}</ThemedText>
              </View>
            );
          }
          if (item.kind === 'untagged') {
            return (
              <View style={styles.tagHeader}>
                <ThemedText style={styles.tagLabel}>Sin etiqueta</ThemedText>
                <ThemedText style={styles.tagCount}>{item.count}</ThemedText>
              </View>
            );
          }

          const f = item.fav;
          const tag = f.tags?.[0] ? tagMap.get(f.tags[0]) : null;
          const lectura = lecturaDe(f);
          const texto = lectura ? textoPlano(lectura.versiculos) : f.preview;

          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => setDetailFav(f)}
              activeOpacity={0.75}
            >
              <View style={styles.cardRow}>
                {f.color ? <View style={[styles.colorBar, { backgroundColor: f.color }]} /> : null}
                <View style={styles.cardBody}>
                  <View style={styles.cardTop}>
                    <ThemedText style={styles.cardRef}>{f.referencia}</ThemedText>
                    <ThemedText style={styles.cardTipo}>{f.tipo.toUpperCase()}</ThemedText>
                  </View>
                  <ThemedText style={styles.cardPreview} numberOfLines={3}>{texto}</ThemedText>
                  <View style={styles.cardMetaRow}>
                    {f.tipo === "biblia" ? (
                      <View style={styles.versionBadge}>
                        <ThemedText style={styles.versionBadgeText}>{traduccion.corto}</ThemedText>
                      </View>
                    ) : null}
                    {lectura?.faltan ? (
                      <ThemedText style={styles.cardAviso} numberOfLines={1}>
                        faltan versículos en esta traducción
                      </ThemedText>
                    ) : null}
                  </View>
                  {f.notas ? (
                    <ThemedText style={styles.cardNotas} numberOfLines={1}>📝 {f.notas}</ThemedText>
                  ) : null}
                  {tag ? (
                    <View style={styles.cardTagRow}>
                      <View style={[styles.miniDot, { backgroundColor: tag.color }]} />
                      <ThemedText style={styles.cardTag}>{tag.label}</ThemedText>
                    </View>
                  ) : null}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={!!detailFav} transparent animationType="fade" onRequestClose={() => setDetailFav(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modal, styles.detailModal]}>
            <View style={styles.detailHeader}>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.modalTitle}>{detailFav?.referencia}</ThemedText>
                <View style={styles.detailMeta}>
                  <ThemedText style={styles.detailVersion}>
                    {detailFav?.tipo === "biblia"
                      ? (lecturaDetalle?.traduccion.nombre ?? traduccion.nombre)
                      : detailFav?.tipo.toUpperCase()}
                  </ThemedText>
                  {detailFav?.color ? (
                    <View style={[styles.detailDot, { backgroundColor: detailFav.color }]} />
                  ) : null}
                </View>
              </View>
              <TouchableOpacity onPress={() => setDetailFav(null)} style={styles.closeBtn}>
                <ThemedText style={styles.closeText}>✕</ThemedText>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.detailScroll}
              contentContainerStyle={styles.detailScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {detailFav?.tipo === "biblia" && lecturaDetalle ? (
                lecturaDetalle.versiculos.map((v) => (
                  <View key={v.versiculo} style={styles.detailVerse}>
                    <ThemedText style={styles.detailNum}>{v.versiculo}</ThemedText>
                    <ThemedText style={styles.detailText}>{v.texto}</ThemedText>
                  </View>
                ))
              ) : (
                <ThemedText style={styles.detailText}>{detailFav?.preview}</ThemedText>
              )}

              {lecturaDetalle?.faltan ? (
                <ThemedText style={styles.detailAviso}>
                  Algunos versículos no están disponibles en esta traducción.
                </ThemedText>
              ) : null}

              {detailFav?.notas ? (
                <ThemedText style={styles.detailNotas}>📝 {detailFav.notas}</ThemedText>
              ) : null}
            </ScrollView>

            <View style={styles.detailActions}>
              <TouchableOpacity style={styles.detailBtn} onPress={editarDesdeDetalle}>
                <ThemedText style={styles.detailBtnText}>Editar</ThemedText>
              </TouchableOpacity>
              {detailFav?.tipo === "biblia" && detailFav.libro && detailFav.capitulo != null ? (
                <TouchableOpacity style={styles.detailBtn} onPress={irAlCapitulo}>
                  <ThemedText style={styles.detailBtnText}>Ir al capítulo</ThemedText>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={[styles.detailBtn, styles.detailBtnDanger]}
                onPress={eliminarDetalle}
              >
                <ThemedText style={[styles.detailBtnText, styles.detailBtnDangerText]}>
                  Eliminar
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!editFav} transparent animationType="fade" onRequestClose={() => setEditFav(null)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setEditFav(null)}>
          <View style={styles.modal} onStartShouldSetResponder={() => true}>
            <ThemedText style={styles.modalTitle}>Editar favorito</ThemedText>
            <ThemedText style={styles.modalRef}>{editFav?.referencia}</ThemedText>

            <ThemedText style={styles.inputLabel}>Nota</ThemedText>
            <TextInput
              style={styles.input}
              value={editNotas}
              onChangeText={setEditNotas}
              placeholder="Agregá una nota personal…"
              placeholderTextColor={C.muted}
              multiline
            />

            <ThemedText style={styles.inputLabel}>Color</ThemedText>
            <View style={styles.colorRow}>
              <TouchableOpacity style={[styles.colorSwatch, !editColor && styles.colorActive]} onPress={() => setEditColor(undefined)}>
                <ThemedText style={styles.colorNone}>✕</ThemedText>
              </TouchableOpacity>
              {COLORS.map((c) => (
                <TouchableOpacity
                  key={c.value}
                  style={[styles.colorSwatch, { backgroundColor: c.value }, editColor === c.value && styles.colorActive]}
                  onPress={() => setEditColor(c.value)}
                />
              ))}
            </View>

            <ThemedText style={styles.inputLabel}>Etiqueta</ThemedText>
            <View style={styles.tagRow}>
              {tags.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.tagChip, editTag === t.id && styles.tagChipActive]}
                  onPress={() => setEditTag(editTag === t.id ? null : t.id)}
                >
                  <View style={[styles.miniDot, { backgroundColor: t.color }]} />
                  <ThemedText style={[styles.tagChipText, editTag === t.id && styles.tagChipTextActive]}>{t.label}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.newTagRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={newTagLabel}
                onChangeText={setNewTagLabel}
                placeholder="Nueva etiqueta…"
                placeholderTextColor={C.muted}
              />
              <TouchableOpacity style={styles.addTagBtn} onPress={createTagAndAssign}>
                <ThemedText style={styles.addTagBtnText}>+</ThemedText>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={saveEdit}>
              <ThemedText style={styles.saveBtnText}>Guardar</ThemedText>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: S.lg, paddingBottom: 40 },
  empty: { color: C.muted, fontSize: 14, textAlign: "center", paddingVertical: S.huge },

  header: { marginBottom: S.md },
  filtroLabel: { color: C.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: S.sm },
  headerHint: { color: C.muted, fontSize: 11, marginTop: S.xs },
  chipRow: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: S.md, paddingVertical: S.sm, borderRadius: R.xxl,
    borderWidth: 1, borderColor: C.goldDim,
  },
  chipActive: { backgroundColor: C.gold, borderColor: C.gold },
  chipText: { color: C.gold, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: C.navy },
  chipScroll: { gap: S.sm, paddingRight: S.md },
  chipSmall: {
    paddingHorizontal: S.md, paddingVertical: 6, borderRadius: R.xxl,
    borderWidth: 1, borderColor: C.goldDim,
  },
  chipSmallText: { color: C.text, fontSize: 12 },

  tagHeader: { flexDirection: 'row', alignItems: 'center', paddingTop: S.lg, paddingBottom: S.sm, gap: S.sm },
  tagDot: { width: 10, height: 10, borderRadius: 5 },
  tagLabel: { color: C.gold, fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  tagCount: { color: C.muted, fontSize: 12, marginLeft: 'auto' },

  card: { backgroundColor: C.navyMid, borderRadius: R.lg, marginBottom: S.sm, overflow: 'hidden' },
  cardRow: { flexDirection: 'row' },
  colorBar: { width: 4 },
  cardBody: { flex: 1, padding: S.lg },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: S.xs },
  cardRef: { color: C.text, fontSize: 14, fontWeight: '600', flex: 1 },
  cardTipo: { color: C.gold, fontSize: 10, fontWeight: '700', letterSpacing: 1, marginLeft: S.sm },
  cardPreview: { color: C.muted, fontSize: 13, lineHeight: 18 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm, marginTop: S.sm, flexWrap: 'wrap' },
  versionBadge: { backgroundColor: C.goldDim, borderRadius: R.sm, paddingHorizontal: 8, paddingVertical: 2 },
  versionBadgeText: { color: C.goldLight, fontSize: 10, fontWeight: '700' },
  cardAviso: { color: '#E0A070', fontSize: 10, flexShrink: 1 },
  cardNotas: { color: C.goldLight, fontSize: 12, marginTop: S.xs, fontStyle: 'italic' },
  cardTagRow: { flexDirection: 'row', alignItems: 'center', marginTop: S.xs, gap: 4 },
  miniDot: { width: 6, height: 6, borderRadius: 3 },
  cardTag: { color: C.muted, fontSize: 11 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: S.xl },
  modal: { backgroundColor: C.navyLight, borderRadius: R.xl, padding: S.xl },
  modalTitle: { color: C.text, fontSize: 18, fontWeight: '700', marginBottom: S.xs },
  modalRef: { color: C.gold, fontSize: 13, marginBottom: S.lg },

  detailModal: { maxHeight: '85%' },
  detailHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: S.md },
  detailMeta: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  detailVersion: { color: C.gold, fontSize: 12 },
  detailDot: { width: 10, height: 10, borderRadius: 5 },
  closeBtn: { padding: S.xs },
  closeText: { color: C.muted, fontSize: 18 },
  detailScroll: { flexShrink: 1 },
  detailScrollContent: { paddingBottom: S.md },
  detailVerse: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: S.sm },
  detailNum: { color: C.gold, fontSize: 13, fontWeight: '700', minWidth: 26, textAlign: 'right', paddingTop: 2 },
  detailText: { flex: 1, color: C.text, fontSize: 15, lineHeight: 23 },
  detailAviso: { color: '#E0A070', fontSize: 11, marginTop: S.sm, fontStyle: 'italic' },
  detailNotas: { color: C.goldLight, fontSize: 13, marginTop: S.md, fontStyle: 'italic' },
  detailActions: { flexDirection: 'row', gap: S.sm, marginTop: S.lg, flexWrap: 'wrap' },
  detailBtn: { flex: 1, minWidth: 90, borderRadius: R.md, borderWidth: 1, borderColor: C.goldDim, paddingVertical: S.sm, alignItems: 'center' },
  detailBtnText: { color: C.goldLight, fontSize: 12, fontWeight: '700' },
  detailBtnDanger: { borderColor: '#7A3030' },
  detailBtnDangerText: { color: '#E07070' },

  inputLabel: { color: C.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: S.sm, marginTop: S.md },
  input: { backgroundColor: C.navyMid, color: C.text, borderRadius: R.md, padding: S.md, fontSize: 14, borderWidth: 1, borderColor: C.goldDim, minHeight: 44, textAlignVertical: 'top' },

  colorRow: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
  colorSwatch: { width: 36, height: 36, borderRadius: R.full, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  colorActive: { borderColor: C.gold },
  colorNone: { color: C.muted, fontSize: 14 },

  tagRow: { flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' },
  tagChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.md, paddingVertical: S.sm, borderRadius: R.xxl, borderWidth: 1, borderColor: C.goldDim, gap: 4 },
  tagChipActive: { backgroundColor: C.gold, borderColor: C.gold },
  tagChipText: { color: C.text, fontSize: 13 },
  tagChipTextActive: { color: C.navy, fontWeight: '600' },

  newTagRow: { flexDirection: 'row', gap: S.sm, alignItems: 'flex-end' },
  addTagBtn: { backgroundColor: C.gold, width: 44, height: 44, borderRadius: R.md, alignItems: 'center', justifyContent: 'center' },
  addTagBtnText: { color: C.navy, fontSize: 22, fontWeight: '700' },

  saveBtn: { backgroundColor: C.gold, borderRadius: R.md, paddingVertical: S.md, alignItems: 'center', marginTop: S.lg },
  saveBtnText: { color: C.navy, fontWeight: '700', fontSize: 15 },
});
