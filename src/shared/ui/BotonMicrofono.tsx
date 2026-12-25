import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as haptics from '@/services/haptics';
import { acento, color, font, radius, space } from '@/theme';
import { Icon } from './Icon';
import { Presionable } from './Presionable';

interface Props {
  onPress: () => void;
  grabando?: boolean;
  disabled?: boolean;
  /** Lo que se lee debajo («Toca y habla»). */
  label?: string;
  /** Lo que dice el lector de pantalla. */
  etiqueta?: string;
  /** `lg` es el de empezar a hablar con Wero. */
  tamano?: 'md' | 'lg';
}

const LADO = { md: 80, lg: 96 } as const;
const HALO = { md: 8, lg: 10 } as const;

/** El botón de grabar: círculo de marca con halo. Grabando pasa a rojo con el cuadro de detener. */
export function BotonMicrofono({ onPress, grabando = false, disabled = false, label, etiqueta, tamano = 'md' }: Props) {
  const lado = LADO[tamano];
  const halo = HALO[tamano];
  return (
    <View style={styles.columna}>
      <Presionable
        onPress={() => {
          haptics.tapMedium();
          onPress();
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={etiqueta ?? (grabando ? 'Detener la grabación' : 'Grabar')}
        accessibilityState={{ disabled, busy: grabando }}
        style={[
          styles.centro,
          styles.halo,
          { width: lado + halo * 2, height: lado + halo * 2 },
          grabando && styles.haloGrabando,
          disabled && styles.apagado,
        ]}
      >
        <View style={[styles.centro, styles.circulo, { width: lado, height: lado }, grabando && styles.circuloGrabando]}>
          <Icon name={grabando ? 'stop' : 'microphone'} size="xl" color={color.onPrimario} />
        </View>
      </Presionable>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  columna: { alignItems: 'center', gap: space.sm },
  centro: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  halo: { backgroundColor: color.accentSoft },
  haloGrabando: { backgroundColor: color.wrongSoft },
  circulo: { backgroundColor: color.primario },
  circuloGrabando: { backgroundColor: acento.terracota },
  apagado: { opacity: 0.45 },
  label: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.textMuted, textAlign: 'center' },
});
