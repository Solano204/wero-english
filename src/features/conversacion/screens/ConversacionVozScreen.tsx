import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { VOZ } from '@/config/voz';
import { textoCierre, textoMinutos, textoPlan, type EstadoConversacion } from '@/domain/conversacionVoz';
import { itemsDeVoz, type ConversacionVoz } from '@/domain/historialVoz';
import type { SaldoVoz } from '@/domain/minutosVoz';
import { resumenDe } from '@/domain/resumenVoz';
import type { LineaVoz } from '@/domain/transcripcionVoz';
import { LoDicho } from '@/features/conversacion/components/Dicho';
import { InicioVoz, LetraWero } from '@/features/conversacion/components/InicioVoz';
import { PanelVoz } from '@/features/conversacion/components/PanelVoz';
import { RelojVoz } from '@/features/conversacion/components/RelojVoz';
import { useConversacionVoz } from '@/features/conversacion/hooks/useConversacionVoz';
import { Button, Card, Carga, Header, Icon, NotaInfo, Presionable, Screen } from '@/shared/ui';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';
import { color, font, radius, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Tamaño del botón de hablar: muy por encima del área táctil mínima. En el panel de la conversación va más chico. */
const BOTON_HABLAR = 96;
const BOTON_PANEL = 64;
const HALO = 8;

/**
 * Conversación de voz con Wero: la invitación a hablar, la conversación escrita con sus correcciones, y el aviso cuando
 * se acaban los minutos. Mientras el Worker de voz no esté conectado, el botón no se puede usar y no gasta nada.
 */
export function ConversacionVozScreen() {
  const nav = useNavigation<Nav>();
  const { carga, saldo, estado, aviso, detalle, lineas, historial, inicio, hablar, terminar } = useConversacionVoz();
  const { pedir, hoja } = useConsentimiento();
  // The microphone consent comes first: nothing is opened, and no minute is spent, without it.
  const hablarConPermiso = async (): Promise<void> => {
    if (await pedir('microfono')) await hablar();
  };

  return (
    <Screen>
      <Header onBack={() => nav.goBack()} title="Hablar con Wero" right={saldo ? <RelojVoz key={saldo.disponiblesSeg} segundos={saldo.disponiblesSeg} corriendo={estado?.tipo === 'hablando'} /> : null} />
      <Carga carga={carga} style={styles.relleno} vacio={<NotaInfo>Inicia sesión para hablar con Wero.</NotaInfo>}>
        {() =>
          saldo && estado ? (
            <Contenido
              saldo={saldo}
              estado={estado}
              aviso={aviso}
              detalle={detalle}
              historial={historial}
              actual={inicio === null ? null : { inicio, lineas }}
              hablar={hablarConPermiso}
              terminar={terminar}
              nav={nav}
            />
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
  historial: ConversacionVoz[];
  /** La conversación de esta visita, si ya hubo una. */
  actual: { inicio: number; lineas: LineaVoz[] } | null;
  hablar: () => Promise<void>;
  terminar: () => Promise<void>;
  nav: Nav;
}

function BotonHablar({ hablando, disponible, enPanel, onPress }: { hablando: boolean; disponible: boolean; enPanel: boolean; onPress: () => void }) {
  const lado = enPanel ? BOTON_PANEL : BOTON_HABLAR;
  const halo = enPanel ? 0 : HALO;
  return (
    <Presionable
      onPress={onPress}
      disabled={!disponible}
      accessibilityRole="button"
      accessibilityLabel={hablando ? 'Terminar la conversación' : 'Hablar con Wero'}
      accessibilityState={{ disabled: !disponible }}
      style={[styles.halo, { padding: halo }, !disponible && styles.apagado]}
    >
      <View style={[styles.boton, { width: lado, height: lado }, hablando && styles.botonTerminar]}>
        <Icon name={hablando ? 'stop' : 'microphone'} size={enPanel ? 'lg' : 'xl'} color={color.onPrimario} />
      </View>
    </Presionable>
  );
}

function Contenido({ saldo, estado, aviso, detalle, historial, actual, hablar, terminar, nav }: ContenidoProps) {
  const hablando = estado.tipo === 'hablando';
  const hayActual = (actual?.lineas.length ?? 0) > 0;
  const enCurso = hablando || estado.tipo === 'conectando';
  // While talking only this conversation is drawn: the kept ones made each new piece of text slower to show.
  const items = itemsDeVoz(enCurso ? [] : historial, actual);
  const ultima = historial[historial.length - 1];
  const verResumen = (inicio: number | undefined) => {
    if (inicio !== undefined) nav.navigate('ResumenVoz', { inicio });
  };
  const boton = (enPanel: boolean) => (
    <BotonHablar hablando={hablando} disponible={estado.tipo === 'lista' || hablando} enPanel={enPanel} onPress={() => void (hablando ? terminar() : hablar())} />
  );

  return (
    <>
      {estado.tipo === 'cerrada' ? (
        <Cierre
          {...textoCierre(estado.motivo, saldo, VOZ, Date.now())}
          onResumen={ultima && resumenDe(ultima.lineas).frases > 0 ? () => verResumen(ultima.inicio) : undefined}
          onVolver={() => nav.goBack()}
        />
      ) : null}

      {estado.tipo === 'cerrada' || enCurso || hayActual ? (
        // The conversations stay readable with or without minutes left: the notice goes above, the history below.
        items.length > 0 ? (
          <LoDicho items={items} />
        ) : (
          <View style={styles.vacio}>{enCurso ? <Text style={styles.invita}>Di algo en inglés para empezar.</Text> : null}</View>
        )
      ) : (
        <InicioVoz
          minutos={textoMinutos(saldo)}
          plan={textoPlan(saldo, VOZ)}
          queda={saldo.disponiblesSeg / (60 * (saldo.plan === 'suscrito' ? VOZ.minutosIncluidosMes : VOZ.minutosPrueba))}
          onVerConversaciones={historial.length > 0 ? () => nav.navigate('ConversacionesVoz') : undefined}
        >
          {boton(false)}
        </InicioVoz>
      )}

      {estado.tipo !== 'cerrada' && (enCurso || hayActual) ? (
        <PanelVoz
          tipo={estado.tipo === 'hablando' ? 'hablando' : estado.tipo === 'conectando' ? 'conectando' : 'terminada'}
          ultima={actual?.lineas[actual.lineas.length - 1]}
          frases={enCurso ? 0 : resumenDe(actual?.lineas ?? []).frases}
          onResumen={() => verResumen(actual?.inicio)}
        >
          {boton(true)}
        </PanelVoz>
      ) : null}

      {aviso && !hablando ? (
        <View style={styles.aviso}>
          <NotaInfo>
            <Text style={styles.avisoTexto}>{aviso}</Text>
            {detalle ? <Text style={styles.avisoDetalle}>Detalle: {detalle}</Text> : null}
          </NotaInfo>
        </View>
      ) : null}
      {estado.tipo === 'no_disponible' ? (
        <View style={styles.aviso}>
          <NotaInfo>
            <Text style={styles.avisoTexto}>La conversación con Wero llega pronto. Mientras tanto tus minutos no se gastan.</Text>
          </NotaInfo>
        </View>
      ) : null}
    </>
  );
}

/** Se acabaron los minutos (o el servicio descansa): por qué, el resumen de la última conversación y la salida. */
function Cierre({ titulo, cuerpo, onResumen, onVolver }: { titulo: string; cuerpo: string; onResumen?: () => void; onVolver: () => void }) {
  return (
    <Card>
      <View style={styles.cierreFila}>
        <LetraWero lado={44} />
        <View style={styles.cierreTextos}>
          <Text style={styles.cierreTitulo} accessibilityRole="header">
            {titulo}
          </Text>
          <Text style={styles.cierreCuerpo}>{cuerpo}</Text>
        </View>
      </View>
      {onResumen ? <Button label="Ver mi resumen" onPress={onResumen} full /> : null}
      <Button label="Volver" variant={onResumen ? 'ghost' : 'primary'} onPress={onVolver} full />
    </Card>
  );
}

const styles = StyleSheet.create({
  relleno: { flex: 1 },
  halo: { borderRadius: radius.pill, backgroundColor: color.accentSoft },
  boton: { borderRadius: radius.pill, backgroundColor: color.primario, alignItems: 'center', justifyContent: 'center' },
  botonTerminar: { backgroundColor: color.text },
  apagado: { opacity: 0.45 },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  invita: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted },
  aviso: { marginTop: space.md },
  avisoTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  avisoDetalle: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted, marginTop: space.xs },
  cierreFila: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  cierreTextos: { flex: 1, gap: space.xs },
  cierreTitulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  cierreCuerpo: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
});
