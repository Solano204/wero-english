import React, { memo, useCallback, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AudioButton, Button, Card, Carga, EmptyState, Icon, MedidorMicrofono, Presionable, Screen } from '@/shared/ui';
import { Hueso, HuesoCirculo, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { getRandomEntries } from '@/data/repos/frases';
import { isCloseEnough } from '@/domain/texto';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import * as voz from '@/services/voz';
import { useCarga } from '@/shared/hooks/useCarga';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';
import { acento, blur, color, font, layout, radius, shadow, space, text } from '@/theme';
import { BlurView } from 'expo-blur';
import type { Entry } from '@/types';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;
type Vista = 'voz' | 'transcripcion';

interface Turno {
  id: string;
  entry: Entry;
  oido: string | null;
  acerto: boolean;
}

const FilaTurno = memo(function FilaTurno({ turno }: { turno: Turno }) {
  return (
    <View style={styles.turnoBloque}>
      <View style={styles.burbujaUsuario}>
        <Text style={styles.burbujaUsuarioTexto}>
          {turno.oido ?? 'Sin respuesta registrada'}
        </Text>
      </View>
      {turno.oido && !turno.acerto ? (
        <View style={styles.correccionFila}>
          <Text style={styles.tachado}>{turno.oido}</Text>
          <Text style={styles.corregido}>{turno.entry.phrase}</Text>
        </View>
      ) : null}
    </View>
  );
});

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
  const [historial, setHistorial] = useState<Turno[]>([]);
  const [avisoMic, setAvisoMic] = useState<string | null>(null);

  const micEstado = voz.isAvailable();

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
    const permiso = await voz.requestPermission();
    if (!permiso) {
      setAvisoMic('Activa el permiso de micrófono para practicar hablando.');
      return;
    }
    setAvisoMic(null);
    setParcial('');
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
      onParcial: (t) => setParcial(t),
    });

    setFase('reposo');
    nivel.value = 0;
    const mejor = res.alternativas[0]?.texto ?? (parcial || null);
    const acerto = mejor ? isCloseEnough(mejor, actual.phrase) : false;

    setHistorial((prev) => [
      ...prev,
      { id: `${actual.id}-${prev.length}`, entry: actual, oido: mejor, acerto },
    ]);
  };

  const siguiente = (total: number) => {
    setParcial('');
    setAvisoMic(null);
    setIndice((i) => (i + 1) % Math.max(1, total));
  };

  const renderTurno: ListRenderItem<Turno> = useCallback(
    ({ item }) => <FilaTurno turno={item} />,
    []
  );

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
          const ultimo = historial[historial.length - 1];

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
                  <BlurView intensity={blur.suave} tint="light" style={StyleSheet.absoluteFill} />
                  <MedidorMicrofono nivel={nivel} activo={fase === 'escuchando'} />
                </View>
                {parcial ? <Text style={styles.parcial}>«{parcial}»</Text> : null}
                {ultimo && ultimo.entry.id === actual.id && ultimo.oido ? (
                  <Card compacta style={styles.resultadoCard}>
                    <Text style={[styles.resultadoEstado, ultimo.acerto ? styles.ok : styles.revisar]}>
                      {ultimo.acerto ? 'Sonó claro' : 'Inténtalo otra vez'}
                    </Text>
                    <Text style={styles.oidoTexto}>Oí: «{ultimo.oido}»</Text>
                  </Card>
                ) : null}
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
              <FlatList
                data={historial}
                keyExtractor={(item) => item.id}
                renderItem={renderTurno}
                ListHeaderComponent={
                  <Card compacta style={styles.burbujaWero}>
                    <Text style={styles.burbujaEtiqueta}>Wero</Text>
                    <Text style={styles.burbujaTexto}>{actual.phrase}</Text>
                    <Text style={styles.burbujaSub}>{actual.spanish_main}</Text>
                    <AudioButton path={actual.audio_en} size="sm" label="Escuchar" />
                  </Card>
                }
                ListFooterComponent={avisoMic ? <Text style={styles.aviso}>{avisoMic}</Text> : null}
                contentContainerStyle={styles.chatContenido}
                showsVerticalScrollIndicator={false}
              />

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
    borderRadius: 74,
    backgroundColor: color.cardVidrio,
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
  chatContenido: { paddingHorizontal: layout.screenPad, paddingTop: space.md, paddingBottom: space.xl, gap: space.md },
  burbujaWero: { alignSelf: 'flex-start', maxWidth: '88%', gap: space.xs },
  burbujaEtiqueta: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  burbujaTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  burbujaSub: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  turnoBloque: { alignItems: 'flex-end', gap: space.xs },
  burbujaUsuario: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    backgroundColor: color.accentSoft,
    borderWidth: 1,
    borderColor: color.accentBorde,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  burbujaUsuarioTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  correccionFila: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'flex-end' },
  tachado: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    color: acento.terracota,
    textDecorationLine: 'line-through',
  },
  corregido: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.accent },
  chatPie: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: layout.screenPad,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
});
