import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { VOZ } from '@/config/voz';
import { NOMBRE_MODO, otroModo, textoCierre, textoMinutos, textoPlan, type EstadoConversacion } from '@/domain/conversacionVoz';
import { itemsDeVoz, type ConversacionVoz } from '@/domain/historialVoz';
import { minutosDelPlan, type ModoVoz, type SaldoVoz } from '@/domain/minutosVoz';
import { resumenDe } from '@/domain/resumenVoz';
import type { LineaVoz } from '@/domain/transcripcionVoz';
import { CierreVoz } from '@/features/conversacion/components/CierreVoz';
import { LoDicho } from '@/features/conversacion/components/Dicho';
import { InicioVoz } from '@/features/conversacion/components/InicioVoz';
import { PanelVoz } from '@/features/conversacion/components/PanelVoz';
import { RelojVoz } from '@/features/conversacion/components/RelojVoz';
import { useConversacionVoz } from '@/features/conversacion/hooks/useConversacionVoz';
import { Carga, Header, Icon, NotaInfo, Presionable, Screen } from '@/shared/ui';
import { AvisoSinRed } from '@/shared/ui/AvisoSinRed';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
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
export function ConversacionVozScreen({ route }: Partial<NativeStackScreenProps<RootStackParams, 'ConversacionVoz'>>) {
  const palabra = route?.params?.palabra ?? '';
  const nav = useNavigation<Nav>();
  const { carga, saldo, saldoOtro, estado, aviso, lineas, historial, inicio, hablar, terminar } = useConversacionVoz(palabra);
  const { pedir, hoja } = useConsentimiento();
  // Its own consent comes first, since here the voice leaves the phone: nothing is opened, and no minute is spent, without it.
  const hablarConPermiso = async (): Promise<void> => {
    if (await pedir('voz')) await hablar();
  };

  return (
    <Screen>
      <Header onBack={() => nav.goBack()} title={palabra ? NOMBRE_MODO.palabra : 'Hablar con Wero'} right={saldo ? <RelojVoz key={saldo.disponiblesSeg} segundos={saldo.disponiblesSeg} corriendo={estado?.tipo === 'hablando'} /> : null} />
      <Carga carga={carga} style={styles.relleno} vacio={<NotaInfo>Inicia sesión para hablar con Wero.</NotaInfo>}>
        {() =>
          saldo && estado ? (
            <Contenido
              palabra={palabra}
              saldo={saldo}
              saldoOtro={saldoOtro}
              estado={estado}
              aviso={aviso}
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
  /** La que se practica. Vacía: plática libre. */
  palabra: string;
  saldo: SaldoVoz;
  /** El de la prueba gratis del otro modo, si el Worker ya lo dijo. */
  saldoOtro: SaldoVoz | null;
  estado: EstadoConversacion;
  aviso: string | null;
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

/** La palabra que se practica, siempre a la vista arriba de la plática. */
function PalabraFija({ palabra }: { palabra: string }) {
  return (
    <View style={styles.fija} accessible accessibilityLabel={`Practicas: ${palabra}`}>
      <Text style={styles.fijaEtiqueta}>Practicas</Text>
      <Text style={styles.fijaPalabra} accessibilityLanguage="en-US">
        {palabra}
      </Text>
    </View>
  );
}

function Contenido({ palabra, saldo, saldoOtro, estado, aviso, historial, actual, hablar, terminar, nav }: ContenidoProps) {
  const modo: ModoVoz = palabra ? 'palabra' : 'libre';
  const otro = otroModo(modo);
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
    <BotonHablar hablando={hablando} disponible={(estado.tipo === 'lista' && !sinRed) || hablando} enPanel={enPanel} onPress={() => void (hablando ? terminar() : hablar())} />
  );

  const sinRed = useSinConexion();
  const enPlatica = estado.tipo === 'cerrada' || enCurso || hayActual;

  return (
    <>
      {hablando ? null : <AvisoSinRed texto="Hablar con Wero necesita internet y no hay conexión. No gastas minutos." />}
      {palabra && enPlatica ? <PalabraFija palabra={palabra} /> : null}
      {enPlatica ? (
        // The conversations stay readable with or without minutes left: the history goes above, the notice below.
        items.length > 0 ? (
          <LoDicho items={items} onReportar={enCurso ? undefined : (reporte) => nav.navigate('ReportarWero', reporte)} />
        ) : (
          <View style={styles.vacio}>{enCurso ? <Text style={styles.invita}>{palabra ? 'Wero empieza. Escúchalo.' : 'Di algo en inglés para empezar.'}</Text> : null}</View>
        )
      ) : (
        <InicioVoz
          palabra={palabra}
          sinRed={sinRed}
          minutos={textoMinutos(saldo)}
          plan={textoPlan(saldo, VOZ)}
          queda={saldo.disponiblesSeg / (60 * minutosDelPlan(saldo.plan, VOZ, modo, saldo.minutosMes))}
          onVerConversaciones={historial.length > 0 ? () => nav.navigate('ConversacionesVoz') : undefined}
        >
          {boton(false)}
        </InicioVoz>
      )}

      {estado.tipo === 'cerrada' ? (
        <CierreVoz
          texto={textoCierre(estado.motivo, saldo, VOZ, Date.now(), saldoOtro && { modo: otro, saldo: saldoOtro })}
          onOtroModo={() => (otro === 'palabra' ? nav.replace('PracticaPalabra') : nav.replace('ConversacionVoz'))}
          onPlanes={() => nav.navigate('Planes')}
          onResumen={ultima && resumenDe(ultima.lineas).frases > 0 ? () => verResumen(ultima.inicio) : undefined}
        />
      ) : null}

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

const styles = StyleSheet.create({
  relleno: { flex: 1 },
  halo: { borderRadius: radius.pill, backgroundColor: color.accentSoft },
  boton: { borderRadius: radius.pill, backgroundColor: color.primario, alignItems: 'center', justifyContent: 'center' },
  botonTerminar: { backgroundColor: color.text },
  apagado: { opacity: 0.45 },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  invita: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted },
  fija: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: space.sm, padding: space.md, marginBottom: space.sm, borderRadius: radius.lg, backgroundColor: color.accentSoft },
  fijaEtiqueta: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  fijaPalabra: { flexShrink: 1, fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  aviso: { marginTop: space.md },
  avisoTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
});
