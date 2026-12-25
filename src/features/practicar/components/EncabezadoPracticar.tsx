import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Icon, Presionable, TituloGrande } from '@/shared/ui';
import { color, font, layout, radius, space } from '@/theme';
import { conteo } from '@/domain/texto';

interface Props {
  racha: number;
  onProgreso: () => void;
}

/** El título de la pestaña, con la racha a la derecha: al tocarla abre el progreso, como en Inicio. */
export function EncabezadoPracticar({ racha, onProgreso }: Props) {
  return (
    <TituloGrande
      titulo="Practicar"
      subtitulo="Ejercicios cortos para reforzar"
      derecha={
        racha > 0 ? (
          <Presionable
            onPress={onProgreso}
            accessibilityRole="button"
            accessibilityLabel={`Racha: ${conteo(racha, 'día')}. Ver tu progreso`}
            style={styles.racha}
          >
            <Icon name="fire" size="sm" color={color.star} />
            <Text style={styles.rachaNumero}>{racha}</Text>
          </Presionable>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  racha: {
    minHeight: layout.tapMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.cardVidrio,
  },
  rachaNumero: { fontFamily: font.family.heading, fontSize: font.size.fila, fontVariant: ['tabular-nums'], color: color.text },
});
