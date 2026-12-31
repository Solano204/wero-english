import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hablando, suscribirVoz, vozFaltante, type IdiomaVoz } from '@/services/audio/vozTelefono';
import { registrarFalla } from '@/services/fallas';
import { color, font, radius, space } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';

const CLAVE_AVISADA = 'wero:voz-faltante-avisada';
/**
 * Alto de la marca. Entre la barra de estado y el título de una pantalla hay unos 20 dp (el margen de `Screen` más lo que
 * el encabezado deja al centrar): con más alto que eso tapaba el título de la historia en Aventura.
 */
const ALTO_MARCA = 18;
const NOMBRE_IDIOMA: Readonly<Record<IdiomaVoz, string>> = { en: 'inglés', es: 'español' };

/** Abre «Texto a voz» de Android; si ese teléfono no tiene la pantalla, los ajustes de la app. */
async function abrirTextoAVoz(): Promise<void> {
  try {
    await Linking.sendIntent('com.android.settings.TTS_SETTINGS');
  } catch {
    await Linking.openSettings().catch((e: unknown) => registrarFalla(e, 'voz:abrir-ajustes'));
  }
}

/** El idioma cuya voz falta, solo la primera vez que hace falta en este teléfono. */
function useVozPorInstalar(): [IdiomaVoz | null, () => void] {
  const falta = useSyncExternalStore(suscribirVoz, vozFaltante);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!falta) return;
    void (async () => {
      try {
        if (await AsyncStorage.getItem(CLAVE_AVISADA)) return;
        await AsyncStorage.setItem(CLAVE_AVISADA, falta);
      } catch {
        // Sin poder anotarlo, el aviso sale una vez por sesión.
      }
      setVisible(true);
    })();
  }, [falta]);
  return [visible ? falta : null, () => setVisible(false)];
}

/**
 * Lo que la app dice sobre la voz del teléfono, montado una sola vez encima de todo: la marca chica «Voz del teléfono»
 * mientras suena, y una vez en la vida cómo instalar la voz en inglés si no la hay.
 */
export function AvisoVozTelefono() {
  const insets = useSafeAreaInsets();
  const suena = useSyncExternalStore(suscribirVoz, hablando);
  const [porInstalar, cerrar] = useVozPorInstalar();

  return (
    <>
      {suena ? (
        <View pointerEvents="none" style={[styles.arriba, { top: insets.top }]}>
          <View style={styles.marca}>
            <Icon name="phone" size="sm" color={color.textMuted} />
            <Text style={styles.marcaTexto} maxFontSizeMultiplier={1}>Voz del teléfono</Text>
          </View>
        </View>
      ) : null}
      {porInstalar ? (
        <View style={[styles.abajo, { bottom: insets.bottom + space.lg }]}>
          <Card style={styles.tarjeta}>
            <Text style={styles.titulo}>{`Tu teléfono no tiene voz en ${NOMBRE_IDIOMA[porInstalar]}`}</Text>
            <Text style={styles.texto}>
              {`Para oír las frases sin conexión, instálala en Ajustes de Android → Texto a voz. O descarga los audios de Wero cuando tengas internet.`}
            </Text>
            <View style={styles.botones}>
              <Button label="Entendido" variant="ghost" onPress={cerrar} />
              <Button
                label="Abrir Texto a voz"
                variant="secondary"
                onPress={() => {
                  cerrar();
                  void abrirTextoAVoz();
                }}
              />
            </View>
          </Card>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  arriba: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  marca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    height: ALTO_MARCA,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  marcaTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, lineHeight: ALTO_MARCA - 2, color: color.textMuted },
  abajo: { position: 'absolute', left: space.md, right: space.md },
  tarjeta: { gap: space.sm, backgroundColor: color.surface },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  texto: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
  botones: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm },
});
