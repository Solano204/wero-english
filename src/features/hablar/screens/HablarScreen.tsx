import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AudioButton, BotonMicrofono, BotonNota, Button, Card, Carga, EmptyState, Header, IconButton, MedidorMicrofono, Presionable, Screen } from '@/shared/ui';
import { AvisoSinReconocer } from '@/shared/ui/AvisoSinReconocer';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';
import { Hueso, HuesoCirculo, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { getRandomEntries } from '@/data/repos/frases';
import { guardarIntento, listarIntentos, type IntentoHablar } from '@/data/repos/hablar';
import { oidoFinal, type FraseHablar } from '@/domain/hablar';
import { origenDeFrase } from '@/domain/notas';
import { MAX_INTENTOS_HABLAR } from '@/data/repos/hablarSql';
import { ChatHablar } from '@/features/hablar/components/ChatHablar';
import { ResultadoHablar } from '@/features/hablar/components/ResultadoHablar';
import { registrarFalla, sinEsperar } from '@/services/fallas';
import { isCloseEnough } from '@/domain/texto';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import * as audio from '@/services/audio';
import * as voz from '@/services/voz';
import { useCarga } from '@/shared/hooks/useCarga';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';
import { color, font, layout, radius, space } from '@/theme';
import { reemplazarGrabacion } from '@/services/audio/grabaciones';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;
type Vista = 'voz' | 'transcripcion';

/**
 * «Repite en voz alta»: una frase real del catálogo, su audio y qué entendió el reconocedor local del teléfono
 * (`services/voz`). Se abre desde la pestaña Hablar.
 */
export function HablarScreen() {
  const nav = useNavigation<Nav>();
  const propias = useRoute<RouteProp<RootStackParams, 'VozAlta'>>().params?.frases;
  useCortarAudioAlSalir();
  const user = useAuthStore((s) => s.user);
  const filter = useSettingsStore((s) => s.filter);
  const [vista, setVista] = useState<Vista>('voz');
  const [indice, setIndice] = useState(0);
  const [fase, setFase] = useState<'reposo' | 'preparando' | 'escuchando' | 'procesando'>('reposo');
  const nivel = useSharedValue(0);
  const [parcial, setParcial] = useState('');
  // The latest partial, readable when listening ends (the state inside that callback is the one from when it started).
  const ultimoParcial = useRef('');
  /** Solo existe la grabación del último intento: la anterior se borra al guardar otra. */
  const [miToma, setMiToma] = useState<{ frase: string; uri: string } | null>(null);
  const [intentos, setIntentos] = useState<IntentoHablar[]>([]);
  const [avisoMic, setAvisoMic] = useState<string | null>(null);

  const { pedir, hoja } = useConsentimiento();
  const micEstado = voz.isAvailable();

  // El historial guardado (últimos 200). Si falla la lectura, el chat arranca vacío y la práctica sigue.
  useEffect(() => {
    if (!user) return;
    let vigente = true;
    listarIntentos(user.id).then(
      (lista) => {
        if (vigente) setIntentos(lista);
      },
      (e: unknown) => registrarFalla(e, 'hablar:listarIntentos')
    );
    return () => {
      vigente = false;
    };
  }, [user]);

  const carga = useCarga(
    async (): Promise<FraseHablar[]> => {
      if (propias) return propias.map(({ frase, nota }) => ({ phrase: frase, ipa: '', spanish_main: nota, audio_en: null }));
      if (!user) return [];
      return getRandomEntries(filter(), 20, { conAudio: true, maxWords: 10 });
    },
    [user, filter, propias]
  );

  const hablarAhora = async (actual: FraseHablar) => {
    if (fase !== 'reposo') return;
    if (!micEstado.ok) {
      setAvisoMic(micEstado.razon);
      return;
    }
    // Antes de tocar el micrófono, la hoja que dice adónde va la voz.
    if (!(await pedir('microfono'))) return;
    const permiso = await voz.requestPermission();
    if (!permiso) {
      setAvisoMic('Activa el permiso de micrófono para practicar hablando.');
      return;
    }
    setAvisoMic(null);
    setParcial('');
    ultimoParcial.current = '';
    setFase('preparando');

    const res = await voz.listenOnce({
      candidatos: [actual.phrase],
      onEstado: (e) => {
        if (e === 'escuchando') setFase('escuchando');
        else if (e === 'procesando') setFase('procesando');
      },
      onVolumen: (v) => {
        nivel.value = Math.max(0, Math.min(1, (v + 2) / 12));
      },
      onParcial: (t) => {
        ultimoParcial.current = t;
        setParcial(t);
      },
      grabar: true,
    });

    setFase('reposo');
    nivel.value = 0;
    // The partial has done its job: from here on the only text on screen is the result.
    const mejor = oidoFinal(res.alternativas, ultimoParcial.current);
    setParcial('');
    const acerto = mejor ? isCloseEnough(mejor, actual.phrase) : false;

    const fecha = Date.now();
    const grabacion = user ? reemplazarGrabacion(user.id, 'hablar', res.grabacion, fecha) : null;
    setMiToma(grabacion ? { frase: actual.phrase, uri: grabacion } : null);
    const intento = { frase: actual.phrase, oido: mejor, acerto, fecha, grabacion };
    setIntentos((prev) => [...prev, { id: (prev[prev.length - 1]?.id ?? 0) + 1, ...intento }].slice(-MAX_INTENTOS_HABLAR));
    if (user) sinEsperar(guardarIntento(user.id, intento), 'hablar:guardarIntento');
  };

  const siguiente = (total: number) => {
    setParcial('');
    setAvisoMic(null);
    setIndice((i) => (i + 1) % Math.max(1, total));
  };

  return (
    <Screen padded={false}>
      <View style={styles.cabecera}>
        <Header onBack={() => nav.goBack()} title="Repite en voz alta" subtitle={propias ? 'De tu conversación con Wero' : undefined} />

        <View style={styles.segmento} accessibilityRole="tablist">
          <Presionable
            onPress={() => setVista('voz')}
            accessibilityRole="tab"
            accessibilityState={{ selected: vista === 'voz' }}
            style={[styles.segBtn, vista === 'voz' && styles.segBtnOn]}
          >
            <Text style={[styles.segTexto, vista === 'voz' && styles.segTextoOn]}>Voz</Text>
          </Presionable>
          <Presionable
            onPress={() => setVista('transcripcion')}
            accessibilityRole="tab"
            accessibilityState={{ selected: vista === 'transcripcion' }}
            style={[styles.segBtn, vista === 'transcripcion' && styles.segBtnOn]}
          >
            <Text style={[styles.segTexto, vista === 'transcripcion' && styles.segTextoOn]}>Transcripción</Text>
          </Presionable>
        </View>
      </View>

      <Carga
        carga={carga}
        style={styles.flex}
        esqueleto={
          <ProveedorEsqueleto etiqueta="Cargando frases para hablar" style={styles.esqueleto}>
            <Hueso width="65%" height={24} />
            <HuesoCirculo diametro={140} />
            <Hueso width="80%" height={48} radius={radius.pill} />
          </ProveedorEsqueleto>
        }
        vacio={
          <EmptyState
            icon="microphone"
            title="Sin frases disponibles"
            body="Prueba quitando el modo limpio o activando otro nivel en Ajustes."
          />
        }
      >
        {(entries) => {
          const actual = entries[indice % entries.length];
          if (!actual) return null;
          const ultimo = intentos[intentos.length - 1];
          const miGrabacion = miToma?.frase === actual.phrase ? miToma.uri : null;

          return vista === 'voz' ? (
            <View style={styles.flex}>
              <ScrollView style={styles.flex} contentContainerStyle={styles.vozContenido} showsVerticalScrollIndicator={false}>
                <AvisoSinReconocer />
                <Card>
                  <View style={styles.cabeza}>
                    <Text style={styles.frase} accessibilityLanguage="en-US">
                      {actual.phrase}
                    </Text>
                    <BotonNota origen={origenDeFrase(actual)} icono="bookmark" disabled={fase !== 'reposo'} />
                  </View>
                  {actual.ipa ? <Text style={styles.ipa}>{actual.ipa}</Text> : null}
                  <Text style={styles.espanol}>{actual.spanish_main}</Text>
                  {actual.audio_en ? (
                    <View style={styles.audios}>
                      <AudioButton path={actual.audio_en} label="Escuchar" />
                      <AudioButton path={actual.audio_en} slow />
                    </View>
                  ) : null}
                </Card>

                {fase === 'reposo' && ultimo && ultimo.frase === actual.phrase ? <ResultadoHablar intento={ultimo} /> : null}

                <View style={styles.escucha}>
                  {fase === 'reposo' ? null : <MedidorMicrofono nivel={nivel} activo={fase === 'escuchando'} />}
                  {fase !== 'reposo' && parcial ? <Text style={styles.parcial}>«{parcial}»</Text> : null}
                  {avisoMic ? <Text style={styles.aviso}>{avisoMic}</Text> : null}
                </View>
              </ScrollView>
              <View style={styles.controles}>
                <IconButton
                  icono="headphones"
                  etiqueta="Oír tu grabación"
                  tamano="lg"
                  style={styles.lado}
                  disabled={fase !== 'reposo' || !miGrabacion}
                  onPress={() => void audio.play(miGrabacion)}
                />
                <BotonMicrofono
                  grabando={fase === 'escuchando'}
                  disabled={fase !== 'reposo'}
                  label={fase === 'escuchando' ? 'Te escucho…' : fase !== 'reposo' ? 'Procesando…' : ultimo?.frase === actual.phrase ? 'Otra vez' : 'Toca y habla'}
                  etiqueta="Hablar"
                  onPress={() => void hablarAhora(actual)}
                />
                <IconButton icono="arrow-right" etiqueta="Siguiente frase" tamano="lg" tono="contraste" style={styles.lado} onPress={() => siguiente(entries.length)} />
              </View>
            </View>
          ) : (
            <View style={styles.flex}>
              <ChatHablar intentos={intentos} actual={actual} aviso={avisoMic} />

              <View style={styles.chatPie}>
                <Button
                  label={fase === 'escuchando' ? 'Te escucho…' : 'Responder'}
                  icon="microphone"
                  disabled={fase !== 'reposo'}
                  onPress={() => void hablarAhora(actual)}
                  style={styles.flex}
                />
                <Button
                  label="Otra"
                  variant="secondary"
                  onPress={() => siguiente(entries.length)}
                />
              </View>
            </View>
          );
        }}
      </Carga>
      {hoja}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cabecera: {
    paddingHorizontal: layout.screenPad,
    paddingTop: space.md,
    paddingBottom: space.sm,
    gap: space.md,
  },
  segmento: {
    flexDirection: 'row',
    backgroundColor: color.surfaceHigh,
    borderRadius: radius.pill,
    padding: space.xs,
    gap: space.xs,
  },
  segBtn: {
    flex: 1,
    minHeight: layout.tapMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  segBtnOn: { backgroundColor: color.primario },
  segTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted },
  segTextoOn: { color: color.onPrimario },
  esqueleto: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl, paddingHorizontal: layout.screenPad },
  vozContenido: { paddingHorizontal: layout.screenPad, paddingTop: space.md, paddingBottom: space.xxxl, gap: space.lg },
  cabeza: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  frase: { flex: 1, fontFamily: font.family.display, fontSize: font.size.xxl, lineHeight: font.size.xxl * 1.2, color: color.text },
  ipa: { fontFamily: font.family.ipa, fontSize: font.size.md, color: color.textMuted },
  espanol: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted },
  audios: { flexDirection: 'row', gap: space.sm },
  escucha: { alignItems: 'center', gap: space.md },
  // A la altura del círculo del micrófono, no de su texto.
  lado: { marginTop: space.xl },
  controles: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: space.xxl, paddingVertical: space.md },
  parcial: { fontFamily: font.family.body, fontSize: font.size.md, color: color.accent, textAlign: 'center' },
  aviso: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, textAlign: 'center' },
  chatPie: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: layout.screenPad,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
});
