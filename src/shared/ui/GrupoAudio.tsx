import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, Presionable, type IconName } from '@/shared/ui';
import { color, font, layout, radius, space } from '@/theme';
import { useHayMedio } from '@/shared/hooks/useHayMedio';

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
 * Los botones de audio de una frase como un grupo segmentado compacto (Escuchar · Lento, o Inglés · Lento · Español):
 * una píldora con segmentos del mismo alto de 48 dp, separados por una línea fina. El que suena se enciende con
 * `accentSoft`; uno sin archivo se ve apagado y no se toca. `alSonar` corre al tocar, y quien lo usa reproduce.
 */
export function GrupoAudio({ controles, alSonar, alinear = 'inicio' }: Props) {
  return (
    <View style={[styles.grupo, alinear === 'centro' && styles.centro]}>
      {controles.map((c, i) => (
        <Control key={c.clave} control={c} primero={i === 0} alSonar={alSonar} />
      ))}
    </View>
  );
}

/** Un segmento del grupo. Es componente aparte para suscribirse a su propio archivo: se enciende cuando termina de bajar. */
function Control({ control: c, primero, alSonar }: { control: ControlAudio; primero: boolean; alSonar: Props['alSonar'] }) {
  const sinAudio = !useHayMedio(c.ruta);
  return (
    <Presionable
      onPress={() => alSonar(c.ruta, c.lento)}
      disabled={sinAudio}
      accessibilityRole="button"
      accessibilityLabel={c.descripcion}
      accessibilityState={{ disabled: sinAudio, selected: c.suena }}
      style={[styles.control, c.suena && styles.controlSuena, sinAudio && styles.sinAudio]}
    >
      {primero ? null : <View style={styles.division} />}
      <Icon name={c.icono} size="sm" color={sinAudio ? color.textFaint : color.accent} />
      <Text style={styles.etiqueta}>{c.etiqueta}</Text>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  grupo: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: color.cardVidrio,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    overflow: 'hidden',
  },
  centro: { alignSelf: 'center' },
  control: {
    minHeight: layout.tapMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
  },
  controlSuena: { backgroundColor: color.accentSoft },
  sinAudio: { opacity: 0.4 },
  division: { position: 'absolute', left: 0, top: space.sm, bottom: space.sm, width: 1, backgroundColor: color.border },
  etiqueta: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.accent },
});
