import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AudioButton, Button, Card, Carga, EmptyState, Icon, MedidorMicrofono, Presionable, Screen } from '@/shared/ui';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';
import { Hueso, HuesoCirculo, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { getRandomEntries } from '@/data/repos/frases';
import { guardarIntento, listarIntentos, type IntentoHablar } from '@/data/repos/hablar';
import { oidoFinal, veredictoHablar } from '@/domain/hablar';
import { MAX_INTENTOS_HABLAR } from '@/data/repos/hablarSql';
import { ChatHablar } from '@/features/hablar/components/ChatHablar';
import { registrarFalla, sinEsperar } from '@/services/fallas';
import { isCloseEnough } from '@/domain/texto';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import * as voz from '@/services/voz';
import { useCarga } from '@/shared/hooks/useCarga';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';
import { blur, color, font, layout, radius, shadow, space, text } from '@/theme';
import { Desenfoque, FONDO_VIDRIO } from '@/shared/ui/Vidrio';
import { reemplazarGrabacion } from '@/services/audio/grabaciones';
import type { Entry } from '@/types';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;
type Vista = 'voz' | 'transcripcion';

/**
 * Pestaña Hablar (mockups 43 y 44 en tema claro de vidrio escarchado).
 *
 * Práctica guiada de voz y transcripción con frases reales del catálogo y el
 * reconocedor local del teléfono (`services/voz`). También da acceso directo al
 * modo Aventura.
 */
export function HablarScreen() {
  const nav = useNavigation<Nav>();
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
    async (): Promise<Entry[]> => {
      if (!user) return [];
      return getRandomEntries(filter(), 20, { conAudio: true, maxWords: 10 });
    },
    [user, filter]
  );

  const hablarAhora = async (actual: Entry) => {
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
        <View style={styles.tituloFila}>
          <Text style={styles.titulo} accessibilityRole="header">
            Hablar
          </Text>
          <Presionable
            onPress={() => nav.navigate('AventuraMapa')}
            accessibilityRole="button"
            accessibilityLabel="Abrir modo Aventura"
            style={styles.aventuraBtn}
          >
            <Icon name="explore" size="sm" color={color.accent} />
            <Text style={styles.aventuraTexto}>Aventura</Text>
          </Presionable>
        </View>

        <View style={styles.accesos}>
          <Presionable
            onPress={() => nav.navigate('Shadowing')}
            accessibilityRole="button"
            accessibilityLabel="Abrir Shadowing"
            style={styles.aventuraBtn}
          >
            <Icon name="repeat" size="sm" color={color.accent} />
            <Text style={styles.aventuraTexto}>Shadowing</Text>
          </Presionable>
          <Presionable
            onPress={() => nav.navigate('ConversacionVoz')}
            accessibilityRole="button"
            accessibilityLabel="Hablar con Wero por voz"
            style={styles.aventuraBtn}
          >
            <Icon name="microphone" size="sm" color={color.accent} />
            <Text style={styles.aventuraTexto}>Con Wero</Text>
          </Presionable>
          <Presionable
            onPress={() => nav.navigate('Clips')}
            accessibilityRole="button"
            accessibilityLabel="Abrir Clips"
            style={styles.aventuraBtn}
          >
            <Icon name="play" size="sm" color={color.accent} />
            <Text style={styles.aventuraTexto}>Clips</Text>
          </Presionable>
        </View>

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

          return vista === 'voz' ? (
            <ScrollView contentContainerStyle={styles.vozContenido} showsVerticalScrollIndicator={false}>
              <Text style={styles.subtitulo}>Repite en voz alta</Text>

              <Card elevated style={styles.promptCard}>
                <Text style={styles.frase}>{actual.phrase}</Text>
                {actual.ipa ? <Text style={styles.ipa}>{actual.ipa}</Text> : null}
                <Text style={styles.espanol}>{actual.spanish_main}</Text>
                <View style={styles.audioCentro}>
                  <AudioButton path={actual.audio_en} size="md" label="Escuchar modelo" />
                </View>
              </Card>

              <View style={styles.orbeZona}>
                <View style={styles.orbeExterior}>
                  <Desenfoque intensidad={blur.suave} />
                  <MedidorMicrofono nivel={nivel} activo={fase === 'escuchando'} />
                </View>
                {fase !== 'reposo' && parcial ? <Text style={styles.parcial}>«{parcial}»</Text> : null}
                {fase === 'reposo' && ultimo && ultimo.frase === actual.phrase ? <ResultadoHablar intento={ultimo} /> : null}
                {avisoMic ? <Text style={styles.aviso}>{avisoMic}</Text> : null}
              </View>

              <View style={styles.accionesVoz}>
                <Button
                  label={
                    fase === 'escuchando'
                      ? 'Te escucho…'
                      : fase === 'preparando' || fase === 'procesando'
                        ? 'Procesando…'
                        : 'Toca para hablar'
                  }
                  icon="microphone"
                  size="lg"
                  disabled={fase !== 'reposo'}
                  onPress={() => void hablarAhora(actual)}
                  full
                />
                <Button
                  label="Siguiente frase"
                  variant="secondary"
                  icon="arrow-right"
                  iconAlFinal
                  onPress={() => siguiente(entries.length)}
                  full
                />
              </View>
            </ScrollView>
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

/** The result of the last attempt at this phrase: one card, one verdict. */
function ResultadoHablar({ intento }: { intento: IntentoHablar }) {
  const v = veredictoHablar(intento);
  return (
    <Card compacta style={styles.resultadoCard}>
      <Text style={[styles.resultadoEstado, v.tono === 'claro' ? styles.ok : styles.revisar]}>{v.titulo}</Text>
      {v.detalle ? <Text style={styles.oidoTexto}>{v.detalle}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  accesos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  flex: { flex: 1 },
  cabecera: {
    paddingHorizontal: layout.screenPad,
    paddingTop: space.md,
    paddingBottom: space.sm,
    gap: space.md,
  },
  tituloFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  titulo: { ...text.display, flexShrink: 1 },
  aventuraBtn: {
    minHeight: layout.tapMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.cardVidrio,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    ...shadow.soft,
  },
  aventuraTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.accent },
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
  subtitulo: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  promptCard: { alignItems: 'center', gap: space.sm },
  frase: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.text, textAlign: 'center' },
  ipa: { fontFamily: font.family.ipa, fontSize: font.size.md, color: color.textFaint, textAlign: 'center' },
  espanol: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted, textAlign: 'center' },
  audioCentro: { marginTop: space.xs },
  orbeZona: { alignItems: 'center', gap: space.md },
  orbeExterior: {
    width: 148,
    height: 148,
    borderRadius: radius.pill,
    backgroundColor: FONDO_VIDRIO,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadow.card,
  },
  parcial: { fontFamily: font.family.body, fontSize: font.size.md, color: color.accent, textAlign: 'center' },
  resultadoCard: { alignSelf: 'stretch', alignItems: 'center', gap: space.xs },
  resultadoEstado: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm },
  ok: { color: color.correct },
  revisar: { color: color.wrong },
  oidoTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text, textAlign: 'center' },
  aviso: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, textAlign: 'center' },
  accionesVoz: { gap: space.sm },
  chatPie: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: layout.screenPad,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
});
