import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { origenDeFrase } from '@/domain/notas';
import { BotonMicrofono, BotonNota, Button, Card, Carga, EmptyState, Header, IconButton, NotaInfo, Screen, type IconName } from '@/shared/ui';
import { miles } from '@/domain/texto';
import { useShadowing } from '@/features/shadowing/hooks/useShadowing';
import { color, font, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/**
 * Shadowing: una frase a la vez. El inglés grande arriba y el español abajo, más chico y tenue; oírla normal o lenta,
 * grabarse y oír el original y la toma propia seguidos.
 */
export function ShadowingScreen() {
  const nav = useNavigation<Nav>();
  const s = useShadowing();

  if (!s.actual) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Shadowing" />
        <Carga carga={s.carga} vacio={<EmptyState icon="volume-off" title="Sin frases todavía" body="Shadowing usa las frases del catálogo con audio." />}>
          {() => null}
        </Carga>
      </Screen>
    );
  }

  const grabando = s.fase === 'grabando';

  return (
    <Screen style={styles.pantalla}>
      <Header onBack={() => nav.goBack()} title="Shadowing" subtitle={`Frase ${miles(s.indice + 1)} de ${miles(s.total)}`} />
      <ScrollView style={styles.lleno} contentContainerStyle={styles.cuerpo} showsVerticalScrollIndicator={false}>
        <Card style={styles.tarjeta}>
          <View style={styles.cabeza}>
            <Text style={styles.en} accessibilityLanguage="en-US">
              {s.actual.en}
            </Text>
            <BotonNota
              origen={origenDeFrase({ id: s.actual.id, phrase: s.actual.en, spanish_main: s.actual.es })}
              icono="bookmark"
              disabled={grabando}
            />
          </View>
          <Text style={styles.es}>{s.actual.es}</Text>
          <View style={styles.fila}>
            <Button label="Oír" icon="play" variant="secondary" size="sm" onPress={s.oir} disabled={grabando} />
            <Button label="Lento" icon="slow" variant="secondary" size="sm" onPress={s.oirLento} disabled={grabando} />
          </View>
        </Card>
        <Button
          label={s.comparando ? 'Comparando…' : 'Original y tu voz'}
          icon="repeat"
          variant="secondary"
          onPress={() => void s.compararSeguidos()}
          disabled={s.fase !== 'con_toma' || s.comparando}
          full
        />
        <Text style={styles.pista}>Dale a oír y habla al mismo tiempo que el nativo, como su sombra. Luego grábate y compara.</Text>
        {s.sinMicrofono ? <NotaInfo>Wero necesita el micrófono para grabarte. Dale permiso en los ajustes del teléfono.</NotaInfo> : null}
      </ScrollView>

      <View style={styles.controles}>
        <Redondo label="Anterior" icono="back" onPress={() => void s.anterior()} />
        <BotonMicrofono
          grabando={grabando}
          label={grabando ? 'Detener' : s.fase === 'con_toma' ? 'Otra vez' : 'Grabarme'}
          etiqueta={grabando ? 'Detener la grabación' : 'Grabarme'}
          onPress={() => void s.alternarGrabacion()}
        />
        <Redondo label="Siguiente" icono="arrow-right" principal onPress={() => void s.siguiente()} />
      </View>
      {s.hoja}
    </Screen>
  );
}

function Redondo({ label, icono, principal = false, onPress }: { label: string; icono: IconName; principal?: boolean; onPress: () => void }) {
  return <IconButton icono={icono} etiqueta={label} tamano="lg" tono={principal ? 'contraste' : 'claro'} style={styles.lado} onPress={onPress} />;
}

const styles = StyleSheet.create({
  pantalla: { paddingBottom: space.lg },
  lleno: { flex: 1 },
  cuerpo: { gap: space.md, paddingBottom: space.lg },
  tarjeta: { padding: space.xl },
  cabeza: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  en: { flex: 1, fontFamily: font.family.display, fontSize: font.size.xxl, lineHeight: font.size.xxl * 1.2, color: color.text },
  es: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.45, color: color.textMuted },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pista: { paddingHorizontal: space.md, textAlign: 'center', fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
  // A la altura del círculo del micrófono, no de su texto.
  lado: { marginTop: space.xl },
  controles: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: space.sm },
});
