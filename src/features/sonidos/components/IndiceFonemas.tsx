import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Header } from '@/shared/ui/Header';
import { Presionable } from '@/shared/ui/Presionable';
import type { Rect } from '@/shared/ui/fx/useDesfaseVentana';
import { sinBarras } from '@/domain/vocales';
import { color, font, layout, radius, space } from '@/theme';
import { conteo } from '@/domain/texto';
import type { Fonema } from '@/types';
import { FichaSonido } from './FichaSonido';

const COLUMNAS = 4;
const ALTO_CHIP = 72;
const PUNTO = 8;

type Grupo = 'Vocales' | 'Diptongos' | 'Consonantes';
const GRUPOS: readonly Grupo[] = ['Vocales', 'Diptongos', 'Consonantes'];

function grupoDe(f: Fonema): Grupo {
  if (f.tipo === 'vocal_simple') return 'Vocales';
  if (f.tipo === 'diptongo') return 'Diptongos';
  return 'Consonantes';
}

interface ChipProps {
  fonema: Fonema;
  ancho: number;
  elegido: boolean;
  onElegir: () => void;
}

function ChipFonema({ fonema, ancho, elegido, onElegir }: ChipProps) {
  return (
    <Presionable
      onPress={onElegir}
      accessibilityRole="button"
      accessibilityLabel={`${fonema.nombre}, como en ${fonema.palabra_ancla}. ${fonema.existe_en_espanol ? 'También existe en español' : 'No existe en español'}`}
      accessibilityState={{ selected: elegido }}
      style={[styles.chip, { width: ancho }, elegido && styles.chipElegido]}
    >
      <Text style={[styles.simbolo, elegido && styles.sobreMarca]}>{sinBarras(fonema.ipa)}</Text>
      <Text style={[styles.ancla, elegido && styles.sobreMarca]} numberOfLines={1}>
        {fonema.palabra_ancla}
      </Text>
      {fonema.existe_en_espanol ? null : <View style={[styles.punto, styles.esquina, elegido && styles.puntoElegido]} />}
    </Presionable>
  );
}

interface Props {
  fonemas: Fonema[];
  /** Abre la página de ese fonema (su lugar en `fonemas`); `rect` es donde está su símbolo en la ventana. */
  onAbrir: (indice: number, rect: Rect) => void;
  onAtras: () => void;
}

/**
 * El índice del laboratorio: la ficha del sonido elegido y, debajo, la cuadrícula del grupo (vocales, diptongos o
 * consonantes) con su símbolo IPA y su palabra. Un punto marca los que no existen en español. Tocar uno lo pone en la
 * ficha; de ahí se abre su página completa.
 */
export function IndiceFonemas({ fonemas, onAbrir, onAtras }: Props) {
  const { width } = useWindowDimensions();
  const ancho = Math.floor((width - layout.screenPad * 2 - space.sm * (COLUMNAS - 1)) / COLUMNAS);
  const [grupo, setGrupo] = useState<Grupo>('Vocales');
  const [elegido, setElegido] = useState(0);
  const indexados = fonemas.map((f, i) => ({ f, i }));
  const ficha = fonemas[elegido];

  const cambiarGrupo = (g: Grupo) => {
    setGrupo(g);
    setElegido(Math.max(0, fonemas.findIndex((f) => grupoDe(f) === g)));
  };

  return (
    <ScrollView contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
      <Header onBack={onAtras} title="Los sonidos del inglés" subtitle={conteo(fonemas.length, 'sonido')} />
      {ficha ? <FichaSonido fonema={ficha} onAbrir={(rect) => onAbrir(elegido, rect)} /> : null}

      <View style={styles.pestanas} accessibilityRole="tablist">
        {GRUPOS.map((g) => (
          <Presionable
            key={g}
            onPress={() => cambiarGrupo(g)}
            accessibilityRole="tab"
            accessibilityState={{ selected: g === grupo }}
            style={[styles.pestana, g === grupo && styles.pestanaActiva]}
          >
            <Text style={[styles.pestanaTexto, g === grupo && styles.pestanaTextoActivo]} numberOfLines={1} adjustsFontSizeToFit>
              {`${g} ${fonemas.filter((f) => grupoDe(f) === g).length}`}
            </Text>
          </Presionable>
        ))}
      </View>

      <View style={styles.leyenda} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.punto} />
        <Text style={styles.leyendaTexto}>No existe en español</Text>
      </View>

      <View style={styles.rejilla}>
        {indexados
          .filter(({ f }) => grupoDe(f) === grupo)
          .map(({ f, i }) => (
            <ChipFonema key={f.id} fonema={f} ancho={ancho} elegido={i === elegido} onElegir={() => setElegido(i)} />
          ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingHorizontal: layout.screenPad, paddingTop: space.sm, paddingBottom: space.xxxl, gap: space.md },
  pestanas: { flexDirection: 'row', gap: space.xs, padding: space.xs, borderRadius: radius.md, backgroundColor: color.surfaceAlt },
  pestana: { flex: 1, minHeight: layout.tapMin, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  pestanaActiva: { backgroundColor: color.cardVidrio },
  pestanaTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted },
  pestanaTextoActivo: { color: color.text },
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  leyendaTexto: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    height: ALTO_CHIP,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    borderRadius: radius.md,
    backgroundColor: color.cardVidrio,
  },
  chipElegido: { backgroundColor: color.primario },
  // Charis SIL solo trae Regular: se compensa con tamaño, no con peso.
  simbolo: { fontFamily: font.family.ipa, fontSize: font.size.xl, lineHeight: font.size.xl * 1.4, color: color.text },
  ancla: { fontFamily: font.family.bodySemi, fontSize: font.size.xs, color: color.textMuted },
  sobreMarca: { color: color.onPrimario },
  punto: { width: PUNTO, height: PUNTO, borderRadius: PUNTO / 2, backgroundColor: color.primario },
  puntoElegido: { backgroundColor: color.onPrimario },
  esquina: { position: 'absolute', top: space.sm, right: space.sm },
});
