import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { useKeepAwake } from 'expo-keep-awake';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button, Card, Header, Screen } from '@/shared/ui';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import * as audio from '@/services/audio';
import * as speech from '@/services/voz';
import { color, font, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

/**
 * Diagnóstico de audio (pantalla oculta: 7 toques en la versión, en Ajustes → Acerca de).
 *
 * Corre TAMBIÉN en release, que es donde los testers reportaron que el audio se apaga. Muestra en vivo
 * los contadores del registro de audio y deja correr las dos pruebas sin intervención, con el reporte
 * listo para copiar y pegar en un mensaje. Nada sale del teléfono solo.
 */

const REFRESCO_MS = 500;
const SONIDOS_ESTRES = 600;
const VUELTAS_MICROFONO = 20;

type Estado = 'idle' | 'estres' | 'microfono';

export function DiagnosticoAudioScreen() {
  // La prueba de estrés dura unos 5 minutos: si la pantalla se apaga, la app pasa a segundo plano y el
  // audio se corta, y la prueba mediría eso en vez de la falla.
  useKeepAwake();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { pedir, hoja } = useConsentimiento();
  const [n, setN] = useState(audio.contadoresAudio());
  const [estado, setEstado] = useState<Estado>('idle');
  const [progreso, setProgreso] = useState({ hecho: 0, total: 0 });
  const [resultado, setResultado] = useState<audio.ResultadoPrueba | null>(null);
  const [copiado, setCopiado] = useState<'no' | 'si' | 'falla'>('no');
  // Un ref y no state: la prueba corre fuera de React y necesita leer el valor de AHORA.
  const corriendo = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setN(audio.contadoresAudio()), REFRESCO_MS);
    return () => clearInterval(id);
  }, []);

  // Al salir de la pantalla se corta la prueba: nunca se queda sonando sola de fondo.
  useEffect(
    () => () => {
      corriendo.current = false;
      audio.detenerTodo();
    },
    []
  );

  const correr = useCallback(async (cual: Estado, prueba: () => Promise<audio.ResultadoPrueba>) => {
    if (corriendo.current) {
      corriendo.current = false;
      return;
    }
    corriendo.current = true;
    setEstado(cual);
    setResultado(null);
    setProgreso({ hecho: 0, total: 0 });
    try {
      setResultado(await prueba());
    } finally {
      corriendo.current = false;
      setEstado('idle');
    }
  }, []);

  const estres = () =>
    void correr('estres', () =>
      audio.pruebaDeEstres(
        SONIDOS_ESTRES,
        (hecho, total) => setProgreso({ hecho, total }),
        () => corriendo.current
      )
    );

  const microfono = async () => {
    if (!(await pedir('microfono'))) return;
    void correr('microfono', () =>
      audio.pruebaConMicrofono(
        async () => {
          // Sin candidatos de verdad: aquí no se califica nada, solo se abre y se cierra el micrófono.
          await speech.listenOnce({ candidatos: [], topeMs: 2500 });
        },
        VUELTAS_MICROFONO,
        (hecho, total) => setProgreso({ hecho, total }),
        () => corriendo.current
      )
    );
  };

  const copiar = async () => {
    const cabeza = `Wero ${Constants.expoConfig?.version ?? '?'} · ${Platform.OS} ${String(
      Platform.Version
    )} · diagnóstico de audio`;
    try {
      await Clipboard.setStringAsync(audio.reporteAudio(cabeza));
      setCopiado('si');
    } catch {
      setCopiado('falla');
    }
  };

  const ocupado = estado !== 'idle';

  return (
    <Screen scroll>
      <Header onBack={() => nav.goBack()} title="Diagnóstico de audio" />

      <Text style={styles.intro}>
        Los contadores del audio, en vivo. Si «vivos» o «máximo» pasan de {audio.MAX_PLAYERS_VIVOS}, hay
        una fuga de players: es lo que apagaba el sonido a los 2-3 minutos.
      </Text>

      <SectionTitle title="Players" />
      <Card style={styles.card}>
        <Linea
          etiqueta="Vivos ahora / máximo"
          valor={`${n.playersVivos} / ${n.playersMaximo}`}
          mal={n.playersVivos > audio.MAX_PLAYERS_VIVOS || n.playersMaximo > audio.MAX_PLAYERS_VIVOS}
        />
        <Linea etiqueta="Creados / liberados" valor={`${n.playersCreados} / ${n.playersLiberados}`} />
        <Linea
          etiqueta="Oyentes vivos / máximo"
          valor={`${n.oyentesVivos} / ${n.oyentesMaximo}`}
          mal={n.oyentesVivos > audio.MAX_OYENTES_VIVOS || n.oyentesMaximo > audio.MAX_OYENTES_VIVOS}
        />
        <Linea etiqueta="Invariantes rotas" valor={String(n.invariantesRotas)} mal={n.invariantesRotas > 0} />
      </Card>

      <SectionTitle title="Reproducciones" />
      <Card style={styles.card}>
        <Linea etiqueta="Pedidas" valor={String(n.pedidas)} />
        <Linea etiqueta="Arrancaron" valor={String(n.arrancadas)} />
        <Linea etiqueta="Fallaron" valor={String(n.falladas)} mal={n.falladas > 0} />
        <Linea etiqueta="Players rehechos" valor={String(n.recreados)} mal={n.recreados > 0} />
        <Linea etiqueta="Fallas graves" valor={String(n.graves)} mal={n.graves > 0} />
      </Card>

      <SectionTitle title="Sesión de audio" />
      <Card style={styles.card}>
        <Linea etiqueta="Modo de audio aplicado" valor={`${n.cambiosDeModo} veces`} />
        <Linea etiqueta="Modo listo ahora" valor={audio.audioListo() ? 'sí' : 'no'} />
        <Linea etiqueta="Micrófono (inicios / fines)" valor={`${n.micInicios} / ${n.micFines}`} />
      </Card>

      <SectionTitle title="Pruebas" />
      <Card style={styles.card}>
        <Text style={styles.hint}>
          La prueba de estrés reproduce {SONIDOS_ESTRES} sonidos seguidos (inglés, español, modo lento y
          efectos) con pausas de 300-800 ms: unos 5 minutos de uso real comprimido. Deja el teléfono
          quieto y con la pantalla encendida.
        </Text>
        <Button
          label={estado === 'estres' ? `Detener (${progreso.hecho}/${progreso.total})` : 'Prueba de estrés'}
          onPress={estres}
          variant={estado === 'estres' ? 'secondary' : 'primary'}
          disabled={ocupado && estado !== 'estres'}
          full
        />
        <Text style={styles.hint}>
          La prueba con micrófono alterna {VUELTAS_MICROFONO} veces escuchar → frase → efecto, para ver si
          el audio vuelve después de hablar. Di cualquier cosa en cada vuelta, o deja que se agote el
          tiempo.
        </Text>
        <Button
          label={
            estado === 'microfono' ? `Detener (${progreso.hecho}/${progreso.total})` : 'Prueba con micrófono'
          }
          onPress={() => void microfono()}
          variant={estado === 'microfono' ? 'secondary' : 'primary'}
          disabled={ocupado && estado !== 'microfono'}
          full
        />
      </Card>

      {resultado ? (
        <>
          <SectionTitle title="Resultado" />
          <Card style={styles.card}>
            <Linea etiqueta="Pedidas" valor={String(resultado.pedidas)} />
            <Linea etiqueta="Arrancaron" valor={String(resultado.arrancaron)} />
            <Linea etiqueta="Fallaron" valor={String(resultado.fallaron)} mal={resultado.fallaron > 0} />
            <Linea
              etiqueta="Primera falla"
              valor={resultado.primeraFalla === 0 ? 'ninguna' : `en la n.º ${resultado.primeraFalla}`}
              mal={resultado.primeraFalla > 0}
            />
            <Linea
              etiqueta="Players / oyentes máximo"
              valor={`${resultado.playersMaximo} / ${resultado.oyentesMaximo}`}
              mal={resultado.playersMaximo > audio.MAX_PLAYERS_VIVOS}
            />
            <Linea etiqueta="Duración" valor={`${resultado.segundos} s`} />
          </Card>
        </>
      ) : null}

      <Button
        label={copiado === 'si' ? 'Copiado' : copiado === 'falla' ? 'No se pudo copiar' : 'Copiar reporte'}
        variant="ghost"
        onPress={() => void copiar()}
        style={styles.copiar}
        full
      />
      <Button
        label="Reiniciar contadores"
        variant="ghost"
        onPress={() => {
          audio.reiniciarRegistroAudio();
          setResultado(null);
          setN(audio.contadoresAudio());
        }}
        full
      />

      <SectionTitle title="Últimos eventos" />
      <Card style={styles.card}>
        {audio
          .eventosAudio()
          .slice(-40)
          .reverse()
          .map((e, i) => (
            <Text key={`${String(e.t)}-${String(i)}`} style={styles.evento} numberOfLines={1}>
              {new Date(e.t).toISOString().slice(11, 19)} {e.tipo} {e.pantalla ?? '-'} {e.detalle}
            </Text>
          ))}
      </Card>
      {hoja}
    </Screen>
  );
}

function Linea({ etiqueta, valor, mal }: { etiqueta: string; valor: string; mal?: boolean }) {
  return (
    <View style={styles.linea}>
      <Text style={styles.lineaEtiqueta}>{etiqueta}</Text>
      <Text style={[styles.lineaValor, mal ? styles.lineaMal : null]}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    color: color.textMuted,
    marginBottom: space.lg,
  },
  card: { gap: space.sm },
  hint: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  linea: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  lineaEtiqueta: { flex: 1, fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  lineaValor: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text },
  lineaMal: { color: color.wrong },
  evento: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
  copiar: { marginTop: space.xl },
});
