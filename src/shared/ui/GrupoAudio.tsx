import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from './Icon';
import { Presionable } from './Presionable';
import { color, font, layout, radius, space } from '@/theme';
import { useHaySonido } from '@/shared/hooks/useHaySonido';

export interface ControlAudio {
  clave: string;
  etiqueta: string;
  /** Lo que dice el lector de pantalla («Escuchar en inglés»). */
  descripcion: string;
  icono: IconName;
  ruta: string;
  lento: boolean;
  /** Este audio está sonando ahora: su segmento se enciende. */
  suena: boolean;
}

interface Props {
  controles: ControlAudio[];
  alSonar: (ruta: string, lento: boolean) => void;
  /** `centro` pone el grupo en medio de una columna centrada (la carta de Frases sueltas); por omisión va a la izquierda. */
  alinear?: 'inicio' | 'centro';
}

/**
 * Los botones de audio de una frase (Escuchar · Lento, o Inglés · Lento · Español): una píldora por audio, de 36 dp a la
 * vista y 48 al tacto. La que suena se enciende con el tinte de marca; una sin archivo se ve apagada y no se toca.
 * `alSonar` corre al tocar, y quien lo usa reproduce.
 */
export function GrupoAudio({ controles, alSonar, alinear = 'inicio' }: Props) {
  return (
    <View style={[styles.grupo, alinear === 'centro' && styles.centro]}>
      {controles.map((c) => (
        <Control key={c.clave} control={c} alSonar={alSonar} />
      ))}
    </View>
  );
}

/** Una píldora del grupo. Es componente aparte para suscribirse a su propio archivo: se enciende cuando termina de bajar. */
function Control({ control: c, alSonar }: { control: ControlAudio; alSonar: Props['alSonar'] }) {
  const sinAudio = !useHaySonido(c.ruta);
  return (
    <Presionable
      onPress={() => alSonar(c.ruta, c.lento)}
      disabled={sinAudio}
      accessibilityRole="button"
      accessibilityLabel={c.descripcion}
      accessibilityState={{ disabled: sinAudio, selected: c.suena }}
      style={[styles.toque, sinAudio && styles.sinAudio]}
    >
      <View style={[styles.pildora, c.suena && styles.suena]}>
        <Icon name={c.icono} size="sm" color={c.suena ? color.accentDeep : color.text} />
        <Text style={[styles.etiqueta, c.suena && styles.etiquetaSuena]}>{c.etiqueta}</Text>
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  grupo: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'flex-start', columnGap: space.sm },
  centro: { alignSelf: 'center', justifyContent: 'center' },
  toque: { minHeight: layout.tapMin, justifyContent: 'center' },
  pildora: {
    minHeight: layout.chip,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.cardVidrio,
  },
  suena: { backgroundColor: color.accentSoft, borderColor: color.accent },
  sinAudio: { opacity: 0.4 },
  etiqueta: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text },
  etiquetaSuena: { color: color.accentDeep },
});
