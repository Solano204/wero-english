import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Card, EmptyState, ErrorCarga, Header, Icon, IconButton, Presionable, ProgressBar, Screen } from '@/shared/ui';
import { Hueso, HuesoCirculo, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { MarcoImagen } from '@/shared/ui/MarcoImagen';
import { FraseKaraoke } from '@/shared/ui/fx/FraseKaraoke';
import { PuntosRepeticion } from '@/shared/ui/fx/PuntosRepeticion';
import { color, desaparecer, font, fraseEntra, fraseSale, layout, motionDuration, motionEasing, radius, space } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { useModoOido } from '@/features/oido/hooks/useModoOido';

/** El botón de reproducir: el círculo y el halo que lo rodea. */
const LADO_PLAY = 84;
const HALO_PLAY = 8;
/** La imagen de la frase: grande, sin empujar la frase fuera de la pantalla. */
const LADO_IMAGEN = 168;
const LADO_BOTON = LADO_PLAY + HALO_PLAY * 2;

// Copias locales: un worklet captura un texto, no el objeto de tema entero.
const APAGADA = color.textMuted;

const ENCENDIDA = color.text;

/** A qué ronda (1-3) y qué idioma corresponde el paso `i` de pasosFrase(). */
function interpretaPaso(
  tieneEs: boolean,
  i: number
): { ronda: 1 | 2 | 3; idioma: 'en' | 'es' } {
  if (!tieneEs) {
    return { ronda: (Math.min(i, 2) + 1) as 1 | 2 | 3, idioma: 'en' };
  }
  return {
    ronda: (Math.min(Math.floor(i / 2), 2) + 1) as 1 | 2 | 3,
    idioma: i % 2 === 0 ? 'en' : 'es',
  };
}

/** La traducción: en `textMuted` y se enciende cuando suena el español. Con «reducir movimiento» solo cambia el color. */
function Traduccion({ texto, luz }: { texto: string; luz: boolean }) {
  const reducido = useMovimientoReducido();
  const encendida = useSharedValue(luz ? 1 : 0);

  useEffect(() => {
    const destino = luz ? 1 : 0;
    encendida.set(reducido ? destino : withTiming(destino, { duration: motionDuration.base, easing: motionEasing.entrar }));
  }, [luz, reducido, encendida]);

  const estilo = useAnimatedStyle(() => ({ color: interpolateColor(encendida.get(), [0, 1], [APAGADA, ENCENDIDA]) }));
  return <Animated.Text style={[styles.spanish, estilo]}>{texto}</Animated.Text>;
}

/**
 * P-09, el Modo Oído.
 *
 * Reproduce frase, pausa y sigue, sin que el usuario toque nada. Es para
 * el camión y para lavar trastes. Por eso la pantalla es enorme y solo
 * tiene un botón principal: no se mira, se escucha.
 */
export function EarModeScreen() {
  const { nav, queue, idx, playing, empezo, pausadoPorSistema, pasoIdx, carga, loading, actual, vozEn, analisisEn, despertar, estiloBrillo, alternar, saltar } = useModoOido();
  const { bottom: insetAbajo } = useSafeAreaInsets();

  if (carga.estado === 'error') {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Modo oído" />
        <ErrorCarga onReintentar={carga.reintentar} />
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen transicionCarga={carga.demora ? 'esqueleto' : undefined}>
        <Header onBack={() => nav.goBack()} title="Modo oído" />
        {carga.demora ? (
          <ProveedorEsqueleto etiqueta="Preparando el modo oído" style={styles.esqueletoRaiz}>
            <Card style={styles.tarjeta}>
              <Hueso width={140} height={layout.etiqueta} radius={radius.pill} />
              <Hueso width="80%" height={font.size.display} />
              <Hueso width="55%" height={font.size.lg} />
            </Card>
            <View style={styles.flex} />
            <HuesoCirculo diametro={LADO_BOTON} style={styles.esqueletoCentrado} />
          </ProveedorEsqueleto>
        ) : null}
      </Screen>
    );
  }

  if (queue.length === 0 || !actual) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Modo oído" />
        <EmptyState
          icon="volume-off"
          title="Sin audio todavía"
          body="Este modo usa frases que ya estudiaste y que tengan audio descargado."
          actionLabel="Ir a estudiar"
          onAction={() => nav.replace('Study')}
        />
      </Screen>
    );
  }

  const tieneEs = Boolean(actual.audio_es);
  const { ronda, idioma } = interpretaPaso(tieneEs, pasoIdx);
  // Solo resalta mientras de verdad está sonando: pasoIdx se queda
  // congelado en el paso a retomar cuando está en pausa.
  const sonandoEs = playing && idioma === 'es';
  const estado = playing ? (sonandoEs ? 'Sonando en español' : 'Sonando en inglés') : empezo ? 'En pausa' : 'Listo para empezar';
  const accion = playing ? 'Pausar' : pausadoPorSistema ? 'Seguir escuchando' : empezo ? 'Reanudar' : 'Empezar';

  return (
    <Screen padded={false} edges={['top']} transicionCarga={carga.huboEsqueleto ? 'contenido' : undefined}>
      {/* Cualquier toque despierta la pantalla, sin quitárselo a quien lo recibe (devuelve false). */}
      <View
        style={styles.flex}
        onStartShouldSetResponderCapture={() => {
          despertar();
          return false;
        }}
      >
      <Animated.View style={[styles.cabeza, estiloBrillo]}>
        <Header onBack={() => nav.goBack()} title="Modo oído" subtitle={`Frase ${idx + 1} de ${queue.length}`} />
        <ProgressBar value={idx} total={queue.length} />
      </Animated.View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Card style={styles.tarjeta}>
          <Badge label={estado} tone={playing ? 'accent' : 'neutral'} />
          <Animated.View key={actual.id} entering={fraseEntra()} exiting={fraseSale()} style={styles.frase}>
            <Animated.View style={estiloBrillo}>
              <MarcoImagen path={actual.imagen} mundo={actual.mundo} ancho={LADO_IMAGEN} alto={LADO_IMAGEN} />
            </Animated.View>
            {analisisEn ? <FraseKaraoke palabras={analisisEn.palabras} voz={vozEn} tamano="display" apagada={sonandoEs} /> : null}
            <Traduccion texto={actual.spanish_main} luz={sonandoEs} />
          </Animated.View>
          <Animated.View style={[styles.vuelta, estiloBrillo]}>
            <PuntosRepeticion ronda={ronda} />
            <Text style={styles.vueltaTexto} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {`Vuelta ${ronda} de 3 · repítela en voz alta`}
            </Text>
          </Animated.View>
        </Card>

        {empezo ? null : (
          // La salida va en su propia vista: el brillo anima la opacidad del texto y una animación de salida en el mismo
          // nodo pelearía por esa misma propiedad.
          <Animated.View exiting={desaparecer()}>
            <Animated.View style={[styles.hint, estiloBrillo]}>
              <Icon name="headphones" size="md" color={color.textMuted} />
              <Text style={styles.hintTexto}>
                Guarda el teléfono. Cada frase suena en inglés y en español, tres veces, para que la repitas.
              </Text>
            </Animated.View>
          </Animated.View>
        )}
      </ScrollView>

      {pausadoPorSistema && !playing ? (
        <Text style={styles.pausado} accessibilityLiveRegion="polite">
          Pausado
        </Text>
      ) : null}

      <Animated.View style={[styles.controles, { paddingBottom: space.lg + insetAbajo }, estiloBrillo]}>
        <IconButton icono="previous" etiqueta="Anterior" tamano="lg" onPress={() => saltar(-1)} disabled={idx === 0} />
        <View style={styles.principal}>
          <Presionable onPress={alternar} accessibilityRole="button" accessibilityLabel={accion} style={styles.halo}>
            <View style={styles.play}>
              <Icon name={playing ? 'pause' : 'play'} size="xl" color={color.onPrimario} />
            </View>
          </Presionable>
          <Text style={styles.accion} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {accion}
          </Text>
        </View>
        <IconButton
          icono="next"
          etiqueta="Siguiente"
          tamano="lg"
          onPress={() => saltar(1)}
          disabled={idx >= queue.length - 1}
        />
      </Animated.View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  esqueletoRaiz: { flex: 1, paddingBottom: space.xxl },
  esqueletoCentrado: { alignSelf: 'center' },
  flex: { flex: 1 },
  cabeza: { paddingHorizontal: space.lg, paddingTop: space.sm },
  // Si una frase larga no cabe entre el encabezado y los controles, la zona hace scroll.
  body: {
    flexGrow: 1,
    gap: space.md,
    paddingHorizontal: layout.screenPad,
    paddingVertical: space.lg,
  },
  tarjeta: { alignItems: 'center', gap: space.lg, paddingVertical: space.xl },
  frase: { alignSelf: 'stretch', alignItems: 'center', gap: space.sm },
  vuelta: { alignItems: 'center', gap: space.sm },
  vueltaTexto: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, textAlign: 'center' },
  spanish: {
    fontFamily: font.family.body,
    fontSize: font.size.lg,
    lineHeight: font.size.lg * 1.35,
    textAlign: 'center',
  },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.sm },
  hintTexto: {
    flex: 1,
    fontFamily: font.family.body,
    fontSize: font.size.nota,
    lineHeight: font.size.nota * 1.45,
    color: color.textMuted,
  },
  // Justo encima de los controles: se entiende de un vistazo por qué dejó de sonar.
  pausado: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.sm,
    color: color.textMuted,
    textAlign: 'center',
    paddingHorizontal: space.lg,
    paddingBottom: space.xs,
  },
  // Los controles van fijos abajo, en la zona del pulgar.
  controles: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xxl,
    paddingTop: space.md,
  },
  principal: { alignItems: 'center', gap: space.xs },
  halo: {
    width: LADO_BOTON,
    height: LADO_BOTON,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.accentSoft,
  },
  play: {
    width: LADO_PLAY,
    height: LADO_PLAY,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.primario,
  },
  accion: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.textMuted },
});
