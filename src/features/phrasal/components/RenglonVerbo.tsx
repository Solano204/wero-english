import React, { memo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Presionable } from '@/shared/ui';
import type { Rect } from '@/shared/ui/fx/useDesfaseVentana';
import { color, font, layout, radius, space, text } from '@/theme';
import { conteo } from '@/domain/texto';
import { useTemporizador } from '@/shared/hooks/useTemporizador';

/** Cuánto se espera la medida del verbo antes de abrir la página sin vuelo (ms). */
const MEDIDA_MAX_MS = 250;

export interface FormaRenglon {
  id: number;
  etiqueta: string;
}

interface Props {
  verbo: string;
  formas: FormaRenglon[];
  /** Las formas que coinciden con la búsqueda: sus chips van en `accent`. Vacío si no hay búsqueda. */
  coinciden: readonly number[];
  /** Con el lugar del verbo en la ventana, para que la página lo haga viajar hasta su título. */
  onAbrir: (verbo: string, origen: Rect | null) => void;
}

/**
 * Un verbo de la lista: su nombre en `h2`, «14 formas» a la derecha y, debajo, todas sus partículas como chips que
 * bajan de renglón. Todo el renglón se toca; al tocarlo mide dónde está el verbo en la ventana para que la página lo
 * haga viajar.
 */
export const RenglonVerbo = memo(function RenglonVerbo({ verbo, formas, coinciden, onAbrir }: Props) {
  const verboRef = useRef<Text>(null);
  const tiempo = useTemporizador();

  const abrir = () => {
    let enviado = false;
    const ir = (origen: Rect | null) => {
      if (enviado) return;
      enviado = true;
      onAbrir(verbo, origen);
    };
    if (!verboRef.current) {
      ir(null);
      return;
    }
    verboRef.current.measureInWindow((x, y, width, height) => ir({ x, y, width, height }));
    tiempo.despues(() => ir(null), MEDIDA_MAX_MS);
  };

  return (
    <Presionable
      onPress={abrir}
      accessibilityRole="button"
      accessibilityLabel={`${verbo}, ${conteo(formas.length, 'forma')}: ${formas.map((f) => f.etiqueta).join(', ')}`}
      style={styles.fila}
    >
      <View style={styles.cabeza}>
        <Text ref={verboRef} style={[text.h2, styles.verbo]}>
          {verbo}
        </Text>
        <Text style={styles.formas}>{conteo(formas.length, 'forma')}</Text>
      </View>
      <View style={styles.chips}>
        {formas.map((f) => {
          const marcada = coinciden.includes(f.id);
          return (
            <View key={f.id} style={[styles.chip, marcada && styles.chipMarcado]}>
              <Text style={[styles.etiqueta, marcada && styles.etiquetaMarcada]}>{f.etiqueta}</Text>
            </View>
          );
        })}
      </View>
    </Presionable>
  );
});

const styles = StyleSheet.create({
  fila: {
    minHeight: layout.tapMin,
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: color.cardVidrio,
    borderRadius: radius.lg,
  },
  cabeza: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  // Un verbo largo cede ante «N formas» en vez de empujarla fuera de la tarjeta.
  verbo: { flexShrink: 1 },
  formas: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.bg,
  },
  chipMarcado: { backgroundColor: color.accentSoft },
  etiqueta: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text },
  etiquetaMarcada: { color: color.accentDeep },
});
