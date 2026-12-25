import React, { useRef } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { VOZ } from '@/config/voz';
import { textoCierre, textoMinutos, textoPlan, type EstadoConversacion } from '@/domain/conversacionVoz';
import type { SaldoVoz } from '@/domain/minutosVoz';
import { textoVisible, type LineaVoz } from '@/domain/transcripcionVoz';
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
  const { carga, saldo, estado, aviso, detalle, lineas, hablar, terminar } = useConversacionVoz();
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
            <Contenido saldo={saldo} estado={estado} aviso={aviso} detalle={detalle} lineas={lineas} hablar={hablarConPermiso} terminar={terminar} volver={() => nav.goBack()} />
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
  lineas: LineaVoz[];
  hablar: () => Promise<void>;
  terminar: () => Promise<void>;
  volver: () => void;
}

/** One line of the conversation: the person on the right, Wero on the left. */
function Renglon({ linea }: { linea: LineaVoz }) {
  return (
    <View style={[styles.burbuja, linea.quien === 'tu' ? styles.burbujaTu : styles.burbujaWero]}>
      <Text style={styles.quien}>{linea.quien === 'tu' ? 'Tú' : 'Wero'}</Text>
      <Text style={styles.linea} accessibilityLanguage="en-US">
        {textoVisible(linea)}
      </Text>
    </View>
  );
}

const pintarRenglon = ({ item }: ListRenderItemInfo<LineaVoz>) => <Renglon linea={item} />;
const llaveDeRenglon = (l: LineaVoz) => String(l.id);

/** What was said, as text. It follows the newest line by itself. */
function LoDicho({ lineas }: { lineas: LineaVoz[] }) {
  const lista = useRef<FlatList<LineaVoz>>(null);
  const visibles = lineas.filter((l) => textoVisible(l) !== '');
  return (
    <FlatList
      ref={lista}
      data={visibles}
      keyExtractor={llaveDeRenglon}
      renderItem={pintarRenglon}
      style={styles.dicho}
      contentContainerStyle={styles.dichoContenido}
      onContentSizeChange={() => lista.current?.scrollToEnd({ animated: true })}
      showsVerticalScrollIndicator={false}
    />
  );
}

function Contenido({ saldo, estado, aviso, detalle, lineas, hablar, terminar, volver }: ContenidoProps) {
  if (estado.tipo === 'cerrada') {
    const cierre = textoCierre(estado.motivo, saldo, VOZ, Date.now());
    return (
      <Card elevated style={styles.cierre}>
        <Text style={styles.cierreTitulo} accessibilityRole="header">
          {cierre.titulo}
        </Text>
        <Text style={styles.cierreCuerpo}>{cierre.cuerpo}</Text>
        <Button label="Volver" onPress={volver} full />
      </Card>
    );
  }

  const hablando = estado.tipo === 'hablando';
  const disponible = estado.tipo === 'lista' || hablando;

  return (
    <>
      <View style={styles.saldo} accessibilityRole="summary">
        <Text style={styles.saldoMinutos}>{textoMinutos(saldo)}</Text>
        <Text style={styles.saldoPlan}>{textoPlan(saldo, VOZ)}</Text>
      </View>

      {lineas.length > 0 ? <LoDicho lineas={lineas} /> : null}

      <View style={lineas.length > 0 ? styles.pie : styles.centro}>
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
  dichoContenido: { gap: space.sm, paddingVertical: space.sm },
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
  cierre: { gap: space.md, marginTop: space.xl },
  cierreTitulo: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.text },
  cierreCuerpo: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.textMuted },
});
