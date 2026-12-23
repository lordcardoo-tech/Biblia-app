import { C } from '@/constants/theme';
import { R } from '@/constants/radius';
import { ThemedText } from '@/components/themed-text';
import { TouchableOpacity, View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { separarCita, SIN_LECTURAS_MENSAJE } from '@/utils/liturgia-ui';

export interface SeasonInfo {
  season: string;
  label: string;
  color: string;
  emoji: string;
  colorName: string;
}

interface HeroSectionProps {
  greeting: string;
  season: SeasonInfo | null;
  gospelQuote: string | null;
  gospelRef: string | null;
  onPress: () => void;
  /** `false` cuando la fecha no tiene lecturas cargadas: se muestra el aviso, no una cita. */
  lecturaDisponible?: boolean;
  /** Nombre del día litúrgico calculado por fecha, para el aviso sin lecturas. */
  diaNombre?: string | null;
  /** Cita oficial del Evangelio (calendario de la CEA), si el texto no la trae. */
  citaOficial?: string | null;
}

/**
 * Tarjeta del Evangelio del día: tiempo litúrgico, saludo, la cita en dorado en su propia
 * línea, unas líneas del texto entre comillas y «Tocá para leer más». Puerto de
 * `ui/liturgia/HeroSection.kt`.
 */
export default function HeroSection({
  greeting,
  season,
  gospelQuote,
  gospelRef,
  onPress,
  lecturaDisponible = true,
  diaNombre = null,
  citaOficial = null,
}: HeroSectionProps) {
  const separada = lecturaDisponible && gospelQuote ? separarCita(gospelQuote) : null;
  const citaHero = separada ? (separada.cita ?? citaOficial) : null;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
      <LinearGradient
        colors={[C.navyMid, C.navyLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.hero,
          season ? { borderLeftColor: season.color } : { borderLeftColor: C.gold },
        ]}
      >
        {season ? (
          <View style={styles.seasonRow}>
            <View style={[styles.colorDot, { backgroundColor: season.color }]} />
            <ThemedText style={styles.seasonLabel}>
              {season.emoji} {season.label} · {season.colorName}
            </ThemedText>
          </View>
        ) : null}
        <ThemedText style={styles.greeting}>{greeting}</ThemedText>
        {separada ? (
          <>
            <ThemedText style={styles.evangelioLabel}>Evangelio del día</ThemedText>
            {citaHero ? <ThemedText style={styles.cita}>{citaHero}</ThemedText> : null}
            <ThemedText style={styles.quote} numberOfLines={4}>
              {'\u201C'}{separada.cuerpo}{'\u201D'}
            </ThemedText>
            <ThemedText style={styles.leerMas}>Tocá para leer más</ThemedText>
          </>
        ) : lecturaDisponible ? (
          <>
            <ThemedText style={styles.quote}>
              {'\u201C'}Yo soy el camino, la verdad y la vida.{'\u201D'}
            </ThemedText>
            <ThemedText style={styles.cita}>Juan 14, 6</ThemedText>
          </>
        ) : (
          <>
            {diaNombre ? <ThemedText style={styles.diaNombre}>{diaNombre}</ThemedText> : null}
            <ThemedText style={styles.sinLecturas}>{SIN_LECTURAS_MENSAJE}</ThemedText>
          </>
        )}
        {gospelRef && lecturaDisponible ? <ThemedText style={styles.ref}>{gospelRef}</ThemedText> : null}
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  hero: {
    padding: 20,
    borderRadius: R.lg,
    marginBottom: 15,
    marginHorizontal: 20,
    borderLeftWidth: 4,
  },
  seasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  seasonLabel: {
    color: C.goldLight,
    fontSize: 12,
    fontWeight: '600',
  },
  greeting: {
    color: C.text,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  evangelioLabel: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  cita: {
    color: C.gold,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  quote: {
    color: C.text,
    fontSize: 17,
    fontStyle: 'italic',
    lineHeight: 26,
    marginTop: 8,
  },
  leerMas: {
    color: C.gold,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
  },
  diaNombre: {
    color: C.goldLight,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 23,
    marginTop: 4,
    marginBottom: 8,
  },
  sinLecturas: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  ref: {
    color: C.muted,
    marginTop: 8,
    textAlign: 'right',
  },
});
