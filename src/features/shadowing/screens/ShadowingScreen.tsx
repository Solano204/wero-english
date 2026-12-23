import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Card, Carga, EmptyState, Header, NotaInfo, Screen } from '@/shared/ui';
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
    <Screen scroll>
      <Header onBack={() => nav.goBack()} title="Shadowing" />
      <View style={styles.cuerpo}>
        <Card elevated style={styles.tarjeta}>
          <Text style={styles.contador}>
            Frase {s.indice + 1} de {s.total}
          </Text>
          <Text style={styles.en} accessibilityLanguage="en-US">
            {s.actual.en}
          </Text>
          <Text style={styles.es}>{s.actual.es}</Text>
        </Card>

        <View style={styles.fila}>
          <View style={styles.mitad}>
            <Button label="Oír" icon="play" variant="secondary" onPress={s.oir} disabled={grabando} full />
          </View>
          <View style={styles.mitad}>
            <Button label="Lento" icon="slow" variant="secondary" onPress={s.oirLento} disabled={grabando} full />
          </View>
        </View>

        <Button
          label={grabando ? 'Detener' : s.fase === 'con_toma' ? 'Grabarme otra vez' : 'Grabarme'}
          icon={grabando ? 'stop' : 'microphone'}
          onPress={() => void s.alternarGrabacion()}
          size="lg"
          full
        />

        {s.sinMicrofono ? <NotaInfo>Wero necesita el micrófono para grabarte. Dale permiso en los ajustes del teléfono.</NotaInfo> : null}

        <Button
          label={s.comparando ? 'Comparando…' : 'Original y tu voz'}
          icon="repeat"
          variant="secondary"
          onPress={() => void s.compararSeguidos()}
          disabled={s.fase !== 'con_toma' || s.comparando}
          full
        />

        <Button label="Siguiente" icon="arrow-right" iconAlFinal variant="ghost" onPress={() => void s.siguiente()} full />
      </View>
      {s.hoja}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cuerpo: { gap: space.lg, paddingBottom: space.xxl },
  tarjeta: { gap: space.md, paddingVertical: space.xl },
  contador: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textMuted,
    textAlign: 'center',
  },
  en: {
    fontFamily: font.family.display,
    fontSize: font.size.xxl,
    lineHeight: font.size.xxl * 1.2,
    color: color.text,
    textAlign: 'center',
  },
  es: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.45,
    color: color.textMuted,
    textAlign: 'center',
  },
  fila: { flexDirection: 'row', gap: space.md },
  mitad: { flex: 1 },
});
