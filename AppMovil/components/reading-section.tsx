import { C } from "@/constants/theme";
import { ThemedText } from "@/components/themed-text";
import { View, StyleSheet } from "react-native";
import { useFontSize, fs } from "@/contexts/font-size";
import { separarCita } from "@/utils/liturgia-ui";

/**
 * Sección de lectura plana. `cita` es la cita oficial del calendario de la CEA
 * («Lucas 2, 16-21»): casi todos los textos guardados ya empiezan con su cita, así que
 * la oficial solo se agrega cuando falta, para no repetirla. La cita va en su propia
 * línea, en dorado, fuera del texto. Puerto de `ReadingSection` (`EvangelioScreen.kt`).
 */
export default function ReadingSection({
  label,
  referencia,
  texto,
  cita,
}: {
  label: string;
  referencia?: string | null;
  texto: string;
  cita?: string | null;
}) {
  const { multiplier } = useFontSize();
  const separada = separarCita(texto);
  const citaVisible = separada.cita ?? (cita?.trim() ? cita.trim() : null);
  return (
    <View style={s.block}>
      <ThemedText style={s.label}>{label}</ThemedText>
      {referencia ? <ThemedText style={[s.ref, { fontSize: fs(14, multiplier) }]}>{referencia}</ThemedText> : null}
      {citaVisible ? (
        <ThemedText style={[s.cita, { fontSize: fs(14, multiplier) }]}>{citaVisible}</ThemedText>
      ) : null}
      <ThemedText style={[s.text, { fontSize: fs(15, multiplier), lineHeight: fs(24, multiplier) }]}>
        {separada.cuerpo}
      </ThemedText>
    </View>
  );
}

const s = StyleSheet.create({
  block: { marginTop: 24, marginHorizontal: 16 },
  label: { color: C.gold, fontSize: 12, fontWeight: "700", letterSpacing: 1.2, marginBottom: 6 },
  ref: { color: C.goldLight, fontStyle: "italic", marginBottom: 8 },
  cita: { color: C.gold, fontWeight: "600", marginBottom: 8 },
  text: { color: C.text, lineHeight: 24 },
});
