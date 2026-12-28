import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AudioButton, Button, Card, Icon } from '@/shared/ui';
import { Traduccion } from '@/features/aventura/components/Traduccion';
import { acento, color, font, radius, space } from '@/theme';
import type { EscenarioFinal, FinalCual } from '@/types/aventura';

interface Props {
  tituloEscenario: string;
  finalElegido: EscenarioFinal;
  puntos: number;
  onReiniciar: () => void;
  onVolverMapa: () => void;
}

const ETIQUETA_FINAL: Record<FinalCual, string> = {
  bueno: 'Final bueno',
  triste: 'Final triste',
  malo: 'Final malo',
};

/** Desenlace al terminar los 3 actos de un escenario de Aventura. */
export function VistaFinalAventura({
  tituloEscenario,
  finalElegido,
  puntos,
  onReiniciar,
  onVolverMapa,
}: Props) {
  const cual = finalElegido.cual;

  return (
    <View style={styles.cuerpo}>
      <Card style={styles.card}>
        <View style={styles.cabecera}>
          <View style={[styles.badge, badgeTono[cual]]}>
            <Icon
              name={cual === 'bueno' ? 'check' : cual === 'triste' ? 'info' : 'warning'}
              size="sm"
              color={cual === 'bueno' ? color.correct : cual === 'triste' ? color.accent : acento.terracota}
            />
            <Text style={[styles.badgeTexto, badgeTextoTono[cual]]}>
              {ETIQUETA_FINAL[cual]}
            </Text>
          </View>
          <Text style={styles.puntos}>{puntos >= 0 ? `+${puntos}` : puntos} pts</Text>
        </View>

        <Text style={styles.titulo}>{tituloEscenario}</Text>
        <Text style={styles.narracion}>{finalElegido.texto}</Text>
        <Traduccion texto={finalElegido.texto_es} />

        <AudioButton
          path={finalElegido.audio}
          size="md"
          label="Escuchar desenlace"
          descripcion="Escuchar el desenlace en inglés"
        />
      </Card>

      <Card compacta style={styles.aprendizajeCard}>
        <Text style={styles.aprendizajeEtiqueta}>Lo que deja esta escena</Text>
        <Text style={styles.aprendizajeTexto}>{finalElegido.aprendizaje}</Text>
      </Card>

      <View style={styles.acciones}>
        <Button label="Volver al mapa" onPress={onVolverMapa} full />
        <Button
          label="Jugar de nuevo"
          variant="secondary"
          icon="repeat"
          onPress={onReiniciar}
          full
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cuerpo: { gap: space.lg },
  card: { gap: space.md },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
  badgeTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs },
  puntos: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted },
  titulo: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.text },
  narracion: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.text,
    lineHeight: font.size.md * 1.5,
  },
  aprendizajeCard: { gap: space.xs },
  aprendizajeEtiqueta: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  aprendizajeTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    lineHeight: font.size.md * 1.5,
  },
  acciones: { gap: space.sm },
});

const badgeTono = StyleSheet.create({
  bueno: { backgroundColor: color.correctSoft },
  triste: { backgroundColor: color.accentSoft },
  malo: { backgroundColor: color.wrongSoft },
});

const badgeTextoTono = StyleSheet.create({
  bueno: { color: color.correct },
  triste: { color: color.accent },
  malo: { color: acento.terracota },
});
