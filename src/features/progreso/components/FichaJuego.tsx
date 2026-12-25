import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FichaIcono, Icon, Presionable, type IconName } from '@/shared/ui';
import { color, font, radius, space } from '@/theme';
import { conteo } from '@/domain/texto';
import { textoJuego, type ResumenJuego } from '@/features/progreso/logic/datos';

interface Props {
  nombre: string;
  icono: IconName;
  resumen: ResumenJuego;
  onPress: () => void;
}

/** Una ficha de «Por juego»: ícono, nombre y sus estrellas, o su dato si todavía no tiene. Toda la ficha abre el juego. */
export function FichaJuego({ nombre, icono, resumen, onPress }: Props) {
  const texto = textoJuego(resumen);
  const estrellas = resumen.tipo === 'nivel' ? resumen.estrellas : 0;
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={estrellas > 0 ? `${nombre}. ${texto}, ${conteo(estrellas, 'estrella')}` : `${nombre}. ${texto}`}
      style={styles.ficha}
    >
      <FichaIcono icono={icono} />
      <View style={styles.textos}>
        <Text style={styles.nombre}>{nombre}</Text>
        {estrellas > 0 ? (
          <View style={styles.estrellas}>
            <Icon name="star-filled" size="sm" color={color.starBrillo} />
            <Text style={styles.texto}>{conteo(estrellas, 'estrella')}</Text>
          </View>
        ) : (
          <Text style={styles.texto}>{texto}</Text>
        )}
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  ficha: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.cardVidrio,
  },
  textos: { flex: 1 },
  nombre: { fontFamily: font.family.heading, fontSize: font.size.nota, color: color.text },
  estrellas: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  texto: { flexShrink: 1, fontFamily: font.family.body, fontSize: font.size.xs, lineHeight: font.size.xs * 1.4, color: color.textMuted },
});
