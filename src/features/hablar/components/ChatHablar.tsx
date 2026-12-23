import React, { memo, useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { AudioButton, Icon } from '@/shared/ui';
import type { IntentoHablar } from '@/data/repos/hablar';
import { armarChat, type ItemChat } from '@/domain/hablar';
import { color, font, layout, radius, space } from '@/theme';
import type { Entry } from '@/types';

/**
 * Una fila del chat. Wero a la izquierda (la frase que tocaba); el usuario a la derecha, en verde con palomita si
 * acertó y en ámbar con tache si no, con «Dijiste X, era Y» debajo: el resultado no depende solo del color.
 */
const FilaChat = memo(function FilaChat({ item, actual }: { item: ItemChat; actual: Entry }) {
  if (item.tipo === 'fecha') {
    return (
      <Text style={styles.fecha} accessibilityRole="header">
        {item.etiqueta}
      </Text>
    );
  }
  if (item.tipo === 'wero') {
    return (
      <View style={styles.burbujaWero}>
        <Text style={styles.burbujaEtiqueta}>Wero</Text>
        <Text style={styles.burbujaTexto}>{item.frase}</Text>
        {item.pendiente ? (
          <>
            <Text style={styles.burbujaSub}>{actual.spanish_main}</Text>
            <AudioButton path={actual.audio_en} size="sm" label="Escuchar" />
          </>
        ) : null}
      </View>
    );
  }
  const ok = item.acerto;
  return (
    <View
      style={[styles.burbujaUsuario, ok ? styles.burbujaOk : styles.burbujaMal]}
      accessible
      accessibilityLabel={
        ok ? `Acertaste: ${item.oido ?? ''}` : `No coincidió. Dijiste ${item.oido ?? 'nada'}, era ${item.frase}`
      }
    >
      <View style={styles.usuarioFila}>
        <Icon name={ok ? 'check' : 'close'} size="sm" color={ok ? color.correct : color.wrong} />
        <Text style={[styles.burbujaUsuarioTexto, styles.flexible]}>{item.oido ?? 'No se oyó nada'}</Text>
      </View>
      {ok ? null : (
        <Text style={styles.correccion}>
          {item.oido ? `Dijiste «${item.oido}», era ` : 'Era '}
          <Text style={styles.correccionFrase}>«{item.frase}»</Text>
        </Text>
      )}
    </View>
  );
});

/**
 * La transcripción como chat: invertida, así abre abajo (en lo más nuevo) y se sube para ver lo de antes. Los datos
 * van del más nuevo al más viejo porque la lista invertida dibuja el primero hasta abajo.
 */
export function ChatHablar({ intentos, actual, aviso }: { intentos: IntentoHablar[]; actual: Entry; aviso: string | null }) {
  const items = useMemo(() => armarChat(intentos, Date.now(), actual.phrase).reverse(), [intentos, actual.phrase]);
  const renderItem: ListRenderItem<ItemChat> = useCallback(({ item }) => <FilaChat item={item} actual={actual} />, [actual]);
  return (
    <FlatList
      inverted
      data={items}
      keyExtractor={(item) => item.clave}
      renderItem={renderItem}
      ListHeaderComponent={aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}
      contentContainerStyle={styles.chatContenido}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  aviso: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, textAlign: 'center' },
  chatContenido: { paddingHorizontal: layout.screenPad, paddingTop: space.md, paddingBottom: space.xl, gap: space.md },
  burbujaWero: {
    alignSelf: 'flex-start',
    maxWidth: '85%',
    gap: space.xs,
    backgroundColor: color.cardVidrio,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  fecha: {
    alignSelf: 'center',
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textMuted,
    backgroundColor: color.surfaceHigh,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    overflow: 'hidden',
  },
  burbujaEtiqueta: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  burbujaTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  burbujaSub: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  burbujaUsuario: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    gap: space.xs,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  burbujaOk: { backgroundColor: color.correctSoft, borderColor: color.correct },
  burbujaMal: { backgroundColor: color.wrongSoft, borderColor: color.wrong },
  usuarioFila: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flexible: { flexShrink: 1 },
  burbujaUsuarioTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  correccion: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  correccionFrase: { fontFamily: font.family.bodyStrong, color: color.text },
});
