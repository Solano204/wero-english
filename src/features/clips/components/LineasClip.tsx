import React, { useCallback, useEffect, useRef } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import { origenDeLinea } from '@/domain/notas';
import { BotonNota } from '@/shared/ui';
import type { LineaClip } from '@/domain/clips';
import { color, font, layout, radius, space } from '@/theme';

interface Props {
  clipId: string;
  lineas: readonly LineaClip[];
  /** La línea que va sonando; -1 si todavía ninguna. */
  activa: number;
  /** Las líneas (desde 1) que ya tienen nota. */
  conNota: ReadonlySet<number>;
}

/** Espera a que se pinten los renglones que faltaban antes de volver a buscar la línea. */
const REINTENTO_MS = 100;

/** El subtítulo bilingüe, debajo del video: la línea que suena se resalta y el resto se recorre solo. */
export function LineasClip({ clipId, lineas, activa, conNota }: Props) {
  const lista = useRef<FlatList<LineaClip>>(null);
  const reintento = useRef<ReturnType<typeof setTimeout> | null>(null);

  const irA = useCallback((index: number) => {
    lista.current?.scrollToIndex({ index, viewOffset: space.lg, animated: true });
  }, []);

  useEffect(() => {
    if (activa >= 0) irA(activa);
    return () => {
      if (reintento.current) clearTimeout(reintento.current);
    };
  }, [activa, irA]);

  const pintar = useCallback(
    ({ item, index }: ListRenderItemInfo<LineaClip>) => (
      <View style={[styles.linea, index === activa && styles.lineaActiva]}>
        <View style={styles.textos}>
          <Text style={[styles.en, index === activa && styles.enActiva]} accessibilityLanguage="en-US">
            {item.en}
          </Text>
          <Text style={styles.es}>{item.es}</Text>
        </View>
        <BotonNota origen={origenDeLinea(clipId, index + 1, item)} icono="bookmark" conNota={conNota.has(index + 1)} />
      </View>
    ),
    [activa, clipId, conNota]
  );

  return (
    <FlatList
      ref={lista}
      data={lineas}
      extraData={activa}
      keyExtractor={(l) => String(l.t)}
      renderItem={pintar}
      style={styles.flex}
      contentContainerStyle={styles.contenido}
      showsVerticalScrollIndicator={false}
      // El usuario adelantó el video a una línea sin medir: se acerca con el alto promedio y luego la busca bien.
      onScrollToIndexFailed={({ index, averageItemLength }) => {
        lista.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
        if (reintento.current) clearTimeout(reintento.current);
        reintento.current = setTimeout(() => irA(index), REINTENTO_MS);
      }}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { paddingHorizontal: layout.screenPad, paddingVertical: space.lg, gap: space.sm },
  textos: { flex: 1, gap: space.xs },
  linea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    // Con borde desde el principio, Android sí redondea el fondo que aparece al activarse.
    borderWidth: 1,
    borderColor: 'transparent',
  },
  lineaActiva: { backgroundColor: color.cardVidrio, borderColor: color.cardVidrio },
  en: {
    fontFamily: font.family.heading,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.4,
    color: color.textMuted,
  },
  enActiva: { color: color.text, fontSize: font.size.lg, lineHeight: font.size.lg * 1.35 },
  es: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    lineHeight: font.size.sm * 1.4,
    color: color.textMuted,
  },
});
