import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, FichaIcono, type IconName } from '@/shared/ui';
import { conteo } from '@/domain/texto';
import type { NivelJuego } from '@/types';
import { color, font, layout, space } from '@/theme';

/** Alto total con su margen: el esqueleto reserva lo mismo y la lista no brinca al llegar los datos. */
export const ALTO_SIGUIENTE = 56 + layout.boton + space.md + space.lg * 2;

/** Cuánto trae el nivel: frases por ronda o parejas en el tablero. */
function contenidoNivel(nivel: NivelJuego): string {
  if ('rondas' in nivel) return conteo(nivel.rondas, 'frase');
  if ('pares' in nivel) return conteo(nivel.pares, 'pareja');
  return conteo(nivel.frases, 'frase');
}

interface Props {
  icono: IconName;
  nivel: NivelJuego;
  onJugar: () => void;
}

/** El nivel que sigue, siempre a la vista arriba del mapa, con el botón para jugarlo. */
export function TarjetaSiguiente({ icono, nivel, onJugar }: Props) {
  return (
    <View style={styles.zona}>
      <Card style={styles.tarjeta}>
        <View style={styles.fila}>
          <FichaIcono icono={icono} tamano="lg" />
          <View style={styles.textos}>
            <Text maxFontSizeMultiplier={1.2} style={styles.apoyo}>
              Siguiente
            </Text>
            <Text maxFontSizeMultiplier={1.2} style={styles.titulo}>{`Nivel ${nivel.n}`}</Text>
            <Text maxFontSizeMultiplier={1.2} style={styles.apoyo} numberOfLines={1}>
              {`${contenidoNivel(nivel)} · hasta 3 estrellas`}
            </Text>
          </View>
        </View>
        <Button label={`Jugar nivel ${nivel.n}`} size="lg" full onPress={onJugar} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  zona: { paddingHorizontal: layout.screenPad, paddingBottom: space.sm },
  tarjeta: { gap: space.md, padding: space.lg },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  textos: { flex: 1 },
  apoyo: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.3, color: color.textMuted },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, lineHeight: font.size.lg * 1.25, color: color.text },
});
