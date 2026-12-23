import { C } from '@/constants/theme';
import { S } from '@/constants/spacing';
import { R } from '@/constants/radius';
import { ThemedText } from '@/components/themed-text';
import { View, StyleSheet } from 'react-native';
import { citaLegible } from '@/utils/citas-biblicas';
import { FUENTE_CEA } from '@/utils/liturgia-ui';
import type { DiaCea, LecturasCea } from '@/db/calendario-aea';

/**
 * Citas de las lecturas del día según el calendario de la CEA. Cuando el calendario las
 * trae en la forma común se listan por sección; si el día tiene varias Misas o lecturas a
 * elección, se muestra el texto del día tal como lo publica el calendario.
 * Puerto de `ui/liturgia/CitasCea.kt`.
 */
export default function CitasCea({
  dia,
  aviso,
}: {
  dia: DiaCea;
  aviso?: string;
}) {
  const lecturas = dia.lecturas;
  return (
    <View style={s.tarjeta}>
      <ThemedText style={s.titulo}>LECTURAS DEL DÍA</ThemedText>
      {aviso ? <ThemedText style={s.aviso}>{aviso}</ThemedText> : null}
      {lecturas ? (
        <View style={s.filas}>
          {filasDe(lecturas).map(([etiqueta, cita]) => (
            <View key={etiqueta} style={s.fila}>
              <ThemedText style={s.etiqueta}>{etiqueta}</ThemedText>
              <ThemedText style={s.cita}>{cita}</ThemedText>
            </View>
          ))}
        </View>
      ) : (
        <ThemedText style={s.texto}>{dia.texto}</ThemedText>
      )}
      <ThemedText style={s.fuente}>{FUENTE_CEA}</ThemedText>
    </View>
  );
}

function filasDe(l: LecturasCea): [string, string][] {
  const filas: [string, string][] = [['1ª lectura', l.primera]];
  filas.push(['Salmo', citaLegible(l.salmo).replace(/^Salmo /, '')]);
  if (l.segunda) filas.push(['2ª lectura', l.segunda]);
  filas.push(['Evangelio', l.evangelio]);
  return filas;
}

const s = StyleSheet.create({
  tarjeta: {
    backgroundColor: C.navyMid,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.goldDim,
    padding: S.lg,
  },
  titulo: { color: C.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  aviso: { color: C.text, fontSize: 13, lineHeight: 19, marginTop: S.sm },
  filas: { gap: S.sm, marginTop: S.md },
  fila: { flexDirection: 'row', alignItems: 'flex-start' },
  etiqueta: { color: C.text, fontSize: 14, width: 110 },
  cita: { color: C.goldLight, fontSize: 14, fontWeight: '600', flex: 1 },
  texto: { color: C.text, fontSize: 14, lineHeight: 21, marginTop: S.md },
  fuente: { color: C.muted, fontSize: 11, marginTop: S.md },
});
