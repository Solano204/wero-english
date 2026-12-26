import React, { useEffect, useState, useEffectEvent } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Icon } from '@/shared/ui/Icon';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { PuntoMundo } from '@/shared/ui/PuntoMundo';
import { useHayMedio } from '@/shared/hooks/useHayMedio';
import { CACHE_IMAGEN, imageSource } from '@/services/media';
import { FONDO_TARJETA_IMAGEN, color, font, motionDuration, radius, space } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';

/** Las ilustraciones son cuadradas: sin medidas fijas, el marco también. */
const RAZON = 1;
/** Cuánto puede alejarse la imagen (en proporción) de la del marco para seguir llenándolo sin recortarla de más. */
const TOLERANCIA_RAZON = 0.02;
/** En un marco más angosto que esto el aviso no cabe: va solo el ícono. */
const ANCHO_AVISO = 120;
const FADE_MS = motionDuration.base;
const REVELA_MS = 320;
/** Al entrar en Detalle, la imagen se aleja un poco: de 1.06 a 1. */
const ZOOM_INICIAL = 1.06;
/** Se queda atrás con el scroll: da profundidad sin moverse 1:1. */
const PARALAJE = 0.3;
/** Tope del desplazamiento que cuenta para el paralaje (dp): más que esto no suma nada más. */
const TOPE_PARALAJE = 400;

interface Props {
  path: string | null;
  /** El punto de color del mundo, esquina inferior izquierda del estado vacío. */
  tinte?: string;
  /** Id del mundo, para el ícono del estado vacío. */
  mundo?: string;
  /** Ancho fijo (p. ej. el de la carta del mazo o el tope de alto de Estudio, ya convertido a ancho). */
  ancho?: number;
  /** Alto fijo. Solo tiene efecto junto con `ancho`; sin él, se estira al contenedor y queda cuadrado. */
  alto?: number;
  /**
   * Proporción del marco (ancho entre alto) cuando no lleva medidas fijas: se estira al ancho del contenedor. Por
   * omisión, cuadrado. Un marco apaisado muestra la ilustración cuadrada entera sobre su propio fondo, sin recortarla.
   */
  razon?: number;
  /**
   * Antes de responder, en los ejercicios donde la imagen regala el significado (Estudio): no se ve nada de ella, ni
   * la silueta, y aparece completa al contestar. El nombre viene de cuando se mostraba desenfocada.
   */
  desenfocada?: boolean;
  /** Con esto, la imagen se queda atrás al hacer scroll (Detalle). */
  scrollY?: SharedValue<number>;
  /** Con esto, la imagen se aleja un poco al aparecer: de 1.06 a 1 (Detalle). */
  zoomEntrada?: boolean;
  style?: ViewStyle;
}

/**
 * El espacio de la imagen de una frase: siempre el mismo lugar y tamaño, con imagen o sin
 * ella, para que nada "brinque" al cargar. Un solo componente para Estudio, Detalle y
 * Frases sueltas.
 *
 * Sin archivo: fondo sobrio (degradado + patrón diagonal al 4 %) y un ícono chico, nunca
 * iniciales. Con archivo: mientras la foto carga, un hueso con brillo (del mismo
 * `surfaceAlt` que el fondo del marco, así que no hay salto de color) y luego un fundido sobre el beige del arte
 * de 220 ms; si falla, el estado vacío. `desenfocada` la esconde por completo tras un aviso
 * («Responde para ver la imagen»); al quitarse, aparece entera en 320 ms.
 * `scrollY`/`zoomEntrada` son solo de Detalle. Con reducir movimiento no hay fundido,
 * paralaje ni zoom, y la imagen aparece de golpe.
 */
export function MarcoImagen({ path, tinte, mundo, ancho, alto, razon: razonPedida = RAZON, desenfocada = false, scrollY, zoomEntrada = false, style }: Props) {
  const reducido = useMovimientoReducido();
  const [cargada, setCargada] = useState(false);
  const [fallo, setFallo] = useState(false);
  // La proporción real de la imagen, si ya se cargó (las empaquetadas la traen de antemano).
  const [razonCargada, setRazonCargada] = useState<number | null>(null);
  const opacidadCarga = useSharedValue(0);
  const revelo = useSharedValue(desenfocada && !reducido ? 0 : 1);
  const zoom = useSharedValue(zoomEntrada && !reducido ? ZOOM_INICIAL : 1);

  const hay = useHayMedio(path);
  const source = imageSource(path);
  const conImagen = Boolean(source) && !fallo && hay;
  const medidas = typeof source === 'number' ? Asset.fromModule(source) : null;
  const razon = razonCargada ?? (medidas?.width && medidas.height ? medidas.width / medidas.height : null);
  // Si la imagen tiene la proporción del marco, lo llena (si hay que recortar, desde arriba: nunca se cortan
  // cabezas). Si no, se muestra completa sobre `FONDO_TARJETA_IMAGEN`, el mismo beige liso del arte: no se ve la costura.
  const razonMarco = ancho && alto ? ancho / alto : razonPedida;
  const llena = razon === null || Math.abs(razon - razonMarco) / razonMarco <= TOLERANCIA_RAZON;

  // Cambió la frase (o su imagen): se olvida el fallo/carga anterior en el mismo render (sin un cuadro con el
  // estado viejo) y la opacidad vuelve a cero para fundir otra vez.
  const [pathPrevio, setPathPrevio] = useState(path);
  if (pathPrevio !== path) {
    setPathPrevio(path);
    setCargada(false);
    setFallo(false);
    setRazonCargada(null);
  }
  useEffect(() => {
    opacidadCarga.set(0);
  }, [path, opacidadCarga]);

  useEffect(() => {
    revelo.set(reducido ? (desenfocada ? 0 : 1) : withTiming(desenfocada ? 0 : 1, { duration: REVELA_MS }));
  }, [desenfocada, reducido, revelo]);

  const alMontar = useEffectEvent(() => {
    if (!zoomEntrada) return;
    zoom.set(reducido ? 1 : withTiming(1, { duration: motionDuration.escena }));
    // Solo al montar: es la llegada de la pantalla, no cada cambio de imagen.
  });
  useEffect(() => alMontar(), []);

  const imagenAnim = useAnimatedStyle(() => {
    const desplazamiento = scrollY ? Math.min(Math.max(scrollY.get(), 0), TOPE_PARALAJE) * PARALAJE : 0;
    return {
      // Antes de revelar no se ve nada: una silueta a media opacidad basta para adivinar la frase.
      opacity: opacidadCarga.get() * revelo.get(),
      transform: [{ translateY: reducido ? 0 : desplazamiento }, { scale: zoom.get() }],
    };
  });

  const caja: ViewStyle = ancho && alto ? { width: ancho, height: alto } : { alignSelf: 'stretch', aspectRatio: razonPedida };

  return (
    <View style={[styles.marco, caja, style]} accessible={false} importantForAccessibility="no-hide-descendants">
      <EstadoVacio tinte={tinte} mundo={mundo} visible={!conImagen} />
      {conImagen && !cargada ? (
        <ProveedorEsqueleto etiqueta="Cargando la imagen" mostrarEtiqueta={false} style={StyleSheet.absoluteFill}>
          <Hueso radius={0} style={StyleSheet.absoluteFill} />
        </ProveedorEsqueleto>
      ) : null}
      {conImagen && cargada && desenfocada ? (
        <View style={[StyleSheet.absoluteFill, styles.centro, styles.escondida]}>
          {ancho && ancho < ANCHO_AVISO ? (
            <Icon name="image" size="lg" color={color.textFaint} />
          ) : (
            <Text style={styles.pista}>Responde para ver la imagen</Text>
          )}
        </View>
      ) : null}
      {conImagen ? (
        // Se anima la vista, no la imagen: el Image de expo-image envuelto con
        // createAnimatedComponent lleva onLoad/onError al hilo de UI y revienta con
        // "Tried to synchronously call a Remote Function".
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, imagenAnim]}>
          <View style={styles.fondoImagen} />
          <Image
            source={source ?? undefined}
            contentFit={llena ? 'cover' : 'contain'}
            contentPosition={llena ? 'top' : 'center'}
            cachePolicy={CACHE_IMAGEN}
            recyclingKey={path}
            onLoad={(e) => {
              if (e.source.width && e.source.height) setRazonCargada(e.source.width / e.source.height);
              setCargada(true);
              opacidadCarga.set(reducido ? 1 : withTiming(1, { duration: FADE_MS }));
            }}
            onError={() => setFallo(true)}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

function EstadoVacio({ tinte, mundo, visible }: { tinte?: string; mundo?: string; visible: boolean }) {
  if (!visible) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[color.surface, color.surfaceAlt]} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="marcoImagenPatron" width={14} height={14} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <Line x1="0" y1="0" x2="0" y2="14" stroke={color.textFaint} strokeOpacity={0.04} strokeWidth={1} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#marcoImagenPatron)" />
      </Svg>
      <View style={styles.centro}>
        <Icon name="image" size="lg" color={color.textFaint} />
      </View>
      {tinte ? (
        <View style={styles.puntoWrap}>
          <PuntoMundo tinte={tinte} mundo={mundo} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  marco: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    overflow: 'hidden',
    backgroundColor: color.surfaceAlt,
  },
  fondoImagen: { ...StyleSheet.absoluteFill, backgroundColor: FONDO_TARJETA_IMAGEN },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  escondida: { padding: space.md },
  pista: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textFaint, textAlign: 'center' },
  puntoWrap: { position: 'absolute', left: 10, bottom: 10 },
});
