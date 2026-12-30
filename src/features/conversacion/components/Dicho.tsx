import React, { memo } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import { etiquetaDia } from '@/domain/hablar';
import type { ItemVoz } from '@/domain/historialVoz';
import type { ModoVoz } from '@/domain/minutosVoz';
import { textoVisible, tramosDeErrores, tramosDeRespuesta, type ClaseError, type ErrorVoz, type LineaVoz, type Tramo } from '@/domain/transcripcionVoz';
import { Icon, Presionable } from '@/shared/ui';
import { color, font, layout, radius, space } from '@/theme';

// Red is for mistakes made while talking to Wero (Javier's decision, 24 dec 2026). A suggestion uses the accent blue
// and what is right, green. Colour never goes alone: the wrong words are also underlined and every note carries an icon and words.
const TINTA: Record<ClaseError, string> = { error: color.wrong, sugerencia: color.accent };
/** Behind the marked words: my bubble is blue, so red or blue letters need their own light ground to be read. */
const FONDO: Record<ClaseError, string> = { error: color.wrongSoft, sugerencia: color.accentSoft };

/** A line with the pieces a mistake is about drawn apart. The text is the bubble itself. */
function TextoMarcado({ tramos, mia }: { tramos: Tramo[]; mia: boolean }) {
  return (
    <Text style={[styles.linea, mia ? styles.lineaTu : styles.lineaWero]} accessibilityLanguage="en-US">
      {tramos.map((t, i) => {
        if (!t.clase) return t.texto;
        if (!mia) {
          return (
            <Text key={i} style={styles.bien}>
              {t.texto}
            </Text>
          );
        }
        const tinta = TINTA[t.clase];
        return (
          <Text key={i} style={[styles.marcado, { color: tinta, textDecorationColor: tinta, backgroundColor: FONDO[t.clase] }]}>
            {t.texto}
          </Text>
        );
      })}
    </Text>
  );
}

/** What the Worker sends instead of a correction for a word the microphone misheard (corrector.ts). */
const NO_SE_ENTENDIO = 'no se entendió';

/** Under what the person said, one per mistake: the right form and why. */
function NotaError({ error }: { error: ErrorVoz }) {
  if (error.correcto === NO_SE_ENTENDIO) return <NotaNoSeEntendio dijo={error.dijo} />;
  const esError = error.clase === 'error';
  return (
    <View style={styles.nota} accessibilityLabel={`${esError ? 'Corrección' : 'Sugerencia'}: ${error.correcto}. ${error.porque}`}>
      <Icon name={esError ? 'close' : 'hint'} size="sm" color={TINTA[error.clase]} />
      <View style={styles.notaCuerpo}>
        <Text style={styles.notaTexto}>
          {esError ? 'Se dice: ' : 'También puedes decir: '}
          <Text style={[styles.notaFuerte, { color: color.correct }]} accessibilityLanguage="en-US">
            {error.correcto}
          </Text>
        </Text>
        <Text style={styles.porque}>{error.porque}</Text>
      </View>
    </View>
  );
}

/** Not a correction: the word is underlined in the bubble and here it only says that it was not understood. */
function NotaNoSeEntendio({ dijo }: { dijo: string }) {
  return (
    <View style={styles.nota} accessibilityLabel={`No se entendió: ${dijo}`}>
      <Icon name="info" size="sm" color={color.textMuted} />
      <Text style={styles.notaTexto}>No se entendió</Text>
    </View>
  );
}

/** The sentence was reviewed and had nothing wrong. */
function NotaBien() {
  return (
    <View style={styles.nota} accessibilityLabel="Bien dicho">
      <Icon name="check" size="sm" color={color.correct} />
      <Text style={[styles.notaTexto, { color: color.correct }]}>Bien dicho</Text>
    </View>
  );
}

/** The sentence could not be reviewed: it is said, so that silence is never read as "it was fine". */
function NotaSinRevisar() {
  return (
    <View style={styles.nota}>
      <Icon name="info" size="sm" color={color.textMuted} />
      <Text style={styles.notaTexto}>No se pudo revisar esta frase</Text>
    </View>
  );
}

/** Abre la hoja para reportar lo que dijo Wero. */
export type AlReportar = (reporte: { respuesta: string; modo: ModoVoz }) => void;

function BotonReportar({ onPress }: { onPress: () => void }) {
  return (
    <Presionable onPress={onPress} accessibilityRole="button" accessibilityLabel="Reportar esta respuesta de Wero" style={styles.reportar}>
      <Icon name="report" size="sm" color={color.textMuted} />
      <Text style={styles.reportarTexto}>Reportar</Text>
    </Presionable>
  );
}

/** One line of the conversation: the person on the right, Wero on the left. Only the lines that change are drawn again. */
const Renglon = memo(function Renglon({ linea, respondeA, modo = 'libre', onReportar }: { linea: LineaVoz; respondeA?: ErrorVoz[]; modo?: ModoVoz; onReportar?: AlReportar }) {
  const mia = linea.quien === 'tu';
  const texto = textoVisible(linea);
  const errores = mia ? linea.errores : undefined;
  const tramos = mia ? tramosDeErrores(texto, errores ?? []) : tramosDeRespuesta(texto, respondeA ?? []);
  return (
    <View style={[styles.renglon, mia ? styles.renglonTu : styles.renglonWero]}>
      <Text style={styles.quien}>{mia ? 'Tú' : 'Wero'}</Text>
      <TextoMarcado tramos={tramos} mia={mia} />
      {linea.es ? (
        <Text style={styles.traduccion} accessibilityLanguage="es-MX">
          {linea.es}
        </Text>
      ) : null}
      {errores && errores.length > 0 ? (
        <View style={styles.tarjeta}>
          {errores.map((e, i) => (
            <NotaError key={i} error={e} />
          ))}
        </View>
      ) : null}
      {errores?.length === 0 ? <NotaBien /> : null}
      {linea.sinRevisar && !errores ? <NotaSinRevisar /> : null}
      {linea.interrumpida ? <Text style={styles.interrumpida}>Se interrumpió</Text> : null}
      {!mia && onReportar ? <BotonReportar onPress={() => onReportar({ respuesta: texto, modo })} /> : null}
    </View>
  );
});

const pintarItem = (item: ItemVoz, onReportar?: AlReportar) =>
  item.tipo === 'fecha' ? (
    <Text style={styles.fecha} accessibilityRole="header">
      {etiquetaDia(item.inicio, Date.now())}
    </Text>
  ) : (
    <Renglon linea={item.linea} respondeA={item.respondeA} modo={item.enPalabra ? 'palabra' : 'libre'} onReportar={onReportar} />
  );
const llaveDeItem = (i: ItemVoz) => i.clave;

/**
 * What was said, as text: earlier conversations and the one going on. The list is inverted, newest first, so the
 * newest line is always pinned to the bottom edge, right above the talk button, however fast its text grows. Scrolling
 * to the end after each piece of text arrived late and left the last message cut off (seen on the phone, 24 dec 2026).
 *
 * `onReportar`: each of Wero's lines gets its «Reportar». Missing while talking: opening the sheet would hang up.
 */
export function LoDicho({ items, onReportar }: { items: ItemVoz[]; onReportar?: AlReportar }) {
  const delMasNuevo = [...items].reverse();
  return (
    <FlatList
      inverted
      data={delMasNuevo}
      keyExtractor={llaveDeItem}
      renderItem={({ item }: ListRenderItemInfo<ItemVoz>) => pintarItem(item, onReportar)}
      style={styles.dicho}
      contentContainerStyle={styles.dichoContenido}
      showsVerticalScrollIndicator={false}
    />
  );
}

const ANCHO_BURBUJA = '86%';

const styles = StyleSheet.create({
  dicho: { flex: 1 },
  // Inverted list: its top padding is what shows at the bottom, under the newest line.
  dichoContenido: { gap: space.md, paddingTop: space.md, paddingBottom: space.sm },
  fecha: {
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: radius.sm,
    backgroundColor: color.surfaceAlt,
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textMuted,
    paddingVertical: space.xs,
    paddingHorizontal: space.md,
  },
  renglon: { maxWidth: ANCHO_BURBUJA, gap: space.xs },
  renglonWero: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  renglonTu: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  quien: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.textMuted, marginHorizontal: space.sm },
  linea: {
    overflow: 'hidden',
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    fontFamily: font.family.body,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.4,
  },
  lineaWero: { backgroundColor: color.cardVidrio, color: color.text, borderBottomLeftRadius: space.xs },
  lineaTu: { backgroundColor: color.primario, color: color.onPrimario, borderBottomRightRadius: space.xs },
  marcado: { fontFamily: font.family.bodyStrong, textDecorationLine: 'underline' },
  bien: { fontFamily: font.family.bodyStrong, color: color.correct },
  tarjeta: { alignSelf: 'stretch', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: color.wrongSoft, backgroundColor: color.cardVidrio },
  nota: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  notaCuerpo: { flexShrink: 1, gap: space.xs },
  porque: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  notaTexto: { flexShrink: 1, fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  notaFuerte: { fontFamily: font.family.bodyStrong },
  traduccion: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted, marginHorizontal: space.sm },
  reportar: { minHeight: layout.tapMin, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm },
  reportarTexto: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
  interrumpida: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted, marginHorizontal: space.sm },
});
