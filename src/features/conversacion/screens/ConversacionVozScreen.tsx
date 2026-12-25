import React from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { VOZ } from '@/config/voz';
import { textoCierre, textoMinutos, textoPlan, type EstadoConversacion } from '@/domain/conversacionVoz';
import { etiquetaDia } from '@/domain/hablar';
import { itemsDeVoz, type ItemVoz } from '@/domain/historialVoz';
import type { SaldoVoz } from '@/domain/minutosVoz';
import { textoVisible, tramosDeErrores, tramosDeRespuesta, type ClaseError, type ErrorVoz, type LineaVoz, type Tramo } from '@/domain/transcripcionVoz';
import { useConversacionVoz } from '@/features/conversacion/hooks/useConversacionVoz';
import { Button, Card, Carga, Header, Icon, NotaInfo, Presionable, Screen } from '@/shared/ui';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';
import { color, font, layout, radius, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Tamaño del botón de hablar (mockup 43): muy por encima del área táctil mínima. */
const BOTON_HABLAR = 96;

/**
 * Conversación de voz con Wero (mockup 43, en el tema claro). Muestra los minutos que quedan, el botón de hablar y el
 * cierre cuando se acaban. Mientras el Worker de voz no esté conectado, el botón no se puede usar y no gasta nada.
 */
export function ConversacionVozScreen() {
  const nav = useNavigation<Nav>();
  const { carga, saldo, estado, aviso, detalle, lineas, historial, inicio, hablar, terminar } = useConversacionVoz();
  const items = itemsDeVoz(historial, inicio === null ? null : { inicio, lineas });
  const { pedir, hoja } = useConsentimiento();
  // The microphone consent comes first: nothing is opened, and no minute is spent, without it.
  const hablarConPermiso = async (): Promise<void> => {
    if (await pedir('microfono')) await hablar();
  };

  return (
    <Screen>
      <Header onBack={() => nav.goBack()} title="Hablar con Wero" />
      <Carga carga={carga} style={styles.relleno} vacio={<NotaInfo>Inicia sesión para hablar con Wero.</NotaInfo>}>
        {() =>
          saldo && estado ? (
            <Contenido saldo={saldo} estado={estado} aviso={aviso} detalle={detalle} items={items} hablar={hablarConPermiso} terminar={terminar} volver={() => nav.goBack()} />
          ) : null
        }
      </Carga>
      {hoja}
    </Screen>
  );
}

interface ContenidoProps {
  saldo: SaldoVoz;
  estado: EstadoConversacion;
  aviso: string | null;
  detalle: string;
  items: ItemVoz[];
  hablar: () => Promise<void>;
  terminar: () => Promise<void>;
  volver: () => void;
}

// Red is for mistakes made while talking to Wero (Javier's decision, 24 dec 2026; check:color allows it in this file
// only). A suggestion uses the accent blue and what is right, green. Colour never goes alone: the wrong words are also
// underlined, what was said before a correction is struck through, and every note carries an icon and words.
const TINTA: Record<ClaseError, string> = { error: color.riskStrong, sugerencia: color.accent };

/** A line with the pieces a mistake is about drawn apart. */
function TextoMarcado({ tramos }: { tramos: Tramo[] }) {
  return (
    <Text style={styles.linea} accessibilityLanguage="en-US">
      {tramos.map((t, i) => {
        if (!t.clase) return t.texto;
        const tinta = TINTA[t.clase];
        // In Wero's answer: first what the person said, small and struck through, then the right form.
        if (t.antes) {
          return (
            <Text key={i}>
              <Text style={[styles.antes, { color: tinta, textDecorationColor: tinta }]}>{t.antes}</Text>{' '}
              <Text style={styles.bien}>{t.texto}</Text>
            </Text>
          );
        }
        return (
          <Text key={i} style={[styles.marcado, { color: tinta, textDecorationColor: tinta }]}>
            {t.texto}
          </Text>
        );
      })}
    </Text>
  );
}

/** Under what the person said, one per mistake: the right form and why. */
function NotaError({ error }: { error: ErrorVoz }) {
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

/** The sentence was reviewed and had nothing wrong. */
function NotaBien() {
  return (
    <View style={styles.nota} accessibilityLabel="Bien dicho">
      <Icon name="check" size="sm" color={color.correct} />
      <Text style={[styles.notaTexto, { color: color.correct }]}>Bien dicho</Text>
    </View>
  );
}

/** One line of the conversation: the person on the right, Wero on the left. */
function Renglon({ linea, respondeA }: { linea: LineaVoz; respondeA?: ErrorVoz[] }) {
  const mia = linea.quien === 'tu';
  const texto = textoVisible(linea);
  const errores = mia ? linea.errores : undefined;
  const tramos = mia ? tramosDeErrores(texto, errores ?? []) : tramosDeRespuesta(texto, respondeA ?? []);
  return (
    <View style={[styles.burbuja, mia ? styles.burbujaTu : styles.burbujaWero]}>
      <Text style={styles.quien}>{mia ? 'Tú' : 'Wero'}</Text>
      <TextoMarcado tramos={tramos} />
      {errores?.map((e, i) => <NotaError key={i} error={e} />)}
      {errores?.length === 0 ? <NotaBien /> : null}
      {linea.interrumpida ? <Text style={styles.interrumpida}>Se interrumpió</Text> : null}
    </View>
  );
}

const pintarItem = ({ item }: ListRenderItemInfo<ItemVoz>) =>
  item.tipo === 'fecha' ? (
    <Text style={styles.fecha} accessibilityRole="header">
      {etiquetaDia(item.inicio, Date.now())}
    </Text>
  ) : (
    <Renglon linea={item.linea} respondeA={item.respondeA} />
  );
const llaveDeItem = (i: ItemVoz) => i.clave;

/**
 * What was said, as text: earlier conversations and the one going on. The list is inverted, newest first, so the
 * newest line is always pinned to the bottom edge, right above the talk button, however fast its text grows. Scrolling
 * to the end after each piece of text arrived late and left the last message cut off (seen on the phone, 24 dec 2026).
 */
function LoDicho({ items }: { items: ItemVoz[] }) {
  const delMasNuevo = [...items].reverse();
  return (
    <FlatList
      inverted
      data={delMasNuevo}
      keyExtractor={llaveDeItem}
      renderItem={pintarItem}
      style={styles.dicho}
      contentContainerStyle={styles.dichoContenido}
      showsVerticalScrollIndicator={false}
    />
  );
}

function Contenido({ saldo, estado, aviso, detalle, items, hablar, terminar, volver }: ContenidoProps) {
  const cerrada = estado.tipo === 'cerrada';
  const hablando = estado.tipo === 'hablando';
  const disponible = estado.tipo === 'lista' || hablando;
  const cierre = cerrada ? textoCierre(estado.motivo, saldo, VOZ, Date.now()) : null;

  return (
    <>
      {cierre ? (
        <Card elevated style={styles.cierre}>
          <Text style={styles.cierreTitulo} accessibilityRole="header">
            {cierre.titulo}
          </Text>
          <Text style={styles.cierreCuerpo}>{cierre.cuerpo}</Text>
          <Button label="Volver" onPress={volver} full />
        </Card>
      ) : (
        <View style={styles.saldo} accessibilityRole="summary">
          <Text style={styles.saldoMinutos}>{textoMinutos(saldo)}</Text>
          <Text style={styles.saldoPlan}>{textoPlan(saldo, VOZ)}</Text>
        </View>
      )}

      {/* The conversations stay readable with or without minutes left: the notice goes above, the history below. */}
      {items.length > 0 ? <LoDicho items={items} /> : null}

      {cerrada ? null : (
        <View style={items.length > 0 ? styles.pie : styles.centro}>
          <Text style={styles.estado}>
            {hablando ? 'Hablando con Wero' : estado.tipo === 'conectando' ? 'Conectando…' : 'Toca para hablar en inglés'}
          </Text>
          <Presionable
            onPress={() => void (hablando ? terminar() : hablar())}
            disabled={!disponible}
            accessibilityRole="button"
            accessibilityLabel={hablando ? 'Terminar la conversación' : 'Hablar con Wero'}
            accessibilityState={{ disabled: !disponible }}
            style={[styles.boton, !disponible && styles.botonApagado]}
          >
            <Icon name={hablando ? 'stop' : 'microphone'} size="lg" color={color.onPrimario} />
          </Presionable>
          <Text style={styles.botonEtiqueta}>{hablando ? 'Terminar' : 'Hablar'}</Text>
        </View>
      )}

      {aviso && !hablando ? (
        <NotaInfo>
          <Text style={styles.avisoTexto}>{aviso}</Text>
          {detalle ? <Text style={styles.avisoDetalle}>Detalle: {detalle}</Text> : null}
        </NotaInfo>
      ) : null}
      {estado.tipo === 'no_disponible' ? (
        <NotaInfo>
          <Text style={styles.avisoTexto}>La conversación con Wero llega pronto. Mientras tanto tus minutos no se gastan.</Text>
        </NotaInfo>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  relleno: { flex: 1 },
  saldo: { alignItems: 'center', gap: space.xs, paddingVertical: space.md },
  saldoMinutos: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  saldoPlan: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  // With text on screen the button moves down and the conversation takes the room.
  pie: { alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  avisoTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  avisoDetalle: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint, marginTop: space.xs },
  dicho: { flex: 1 },
  // Inverted list: its top padding is what shows at the bottom, under the newest line.
  dichoContenido: { gap: space.sm, paddingTop: space.md, paddingBottom: space.sm },
  fecha: { alignSelf: 'center', fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.textMuted, paddingVertical: space.xs },
  marcado: { fontFamily: font.family.bodyStrong, textDecorationLine: 'underline' },
  antes: { fontFamily: font.family.body, fontSize: font.size.sm, textDecorationLine: 'line-through' },
  bien: { fontFamily: font.family.bodyStrong, color: color.correct },
  nota: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs, marginTop: space.xs },
  notaCuerpo: { flexShrink: 1, gap: space.xs },
  porque: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  notaTexto: { flexShrink: 1, fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  notaFuerte: { fontFamily: font.family.bodyStrong },
  interrumpida: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint, fontStyle: 'italic' },
  burbuja: { maxWidth: '88%', gap: space.xs, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.md, paddingVertical: space.sm },
  burbujaWero: { alignSelf: 'flex-start', backgroundColor: color.cardVidrio, borderColor: color.bordeVidrio },
  burbujaTu: { alignSelf: 'flex-end', backgroundColor: color.surfaceHigh, borderColor: color.borderStrong },
  quien: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.textFaint, textTransform: 'uppercase', letterSpacing: 0.8 },
  linea: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.45, color: color.text },
  estado: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted },
  boton: {
    width: BOTON_HABLAR,
    height: BOTON_HABLAR,
    minWidth: layout.tapMin,
    minHeight: layout.tapMin,
    borderRadius: radius.pill,
    backgroundColor: color.primario,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonApagado: { opacity: 0.4 },
  botonEtiqueta: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  cierre: { gap: space.md, marginTop: space.md },
  cierreTitulo: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.text },
  cierreCuerpo: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.textMuted },
});
