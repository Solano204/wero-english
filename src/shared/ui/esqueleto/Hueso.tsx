import React, { createContext, useContext, useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { brilloEsqueleto, color, desaparecer, font, layout, motionCiclo, motionEasing, radius, space } from '@/theme';
import { useSenalActiva } from '@/shared/ui/fx/useSenalActiva';

/** Con «reducir movimiento» el hueso se queda fijo a esta opacidad, sin brillo. */
const OPACIDAD_REDUCIDA = 0.6;

/** El valor compartido del brillo (null con «reducir movimiento»: ningún hueso bajo este proveedor lo dibuja). */
const EsqueletoContexto = createContext<SharedValue<number> | null>(null);

interface ProveedorProps {
  /** Lo que anuncia el lector de pantalla y, por defecto, se muestra debajo del esqueleto. */
  etiqueta?: string;
  /** Permite ocultar el texto visible en esqueletos inline pequeños (por defecto visible si hay `etiqueta`). */
  mostrarEtiqueta?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /**
   * Sale con fundido (por defecto). Con `false` se quita de golpe: para cuando el contenido
   * ocupa exactamente su lugar y un fundido lo dejaría encimado sobre el texto que ya llegó.
   */
  salida?: boolean;
}

/**
 * Un solo valor compartido de Reanimated maneja el brillo de TODOS los huesos
 * que cuelgan de aquí: brillan sincronizados y cuesta un bucle, no uno por
 * hueso. Un `ProveedorEsqueleto` por pantalla (o por sección independiente),
 * nunca anidado dentro de otro. Al quitarse sale con un fundido de `base`
 * (220 ms) mientras el contenido entra: el fundido cruzado, sin salto.
 */
export function ProveedorEsqueleto({ etiqueta, mostrarEtiqueta, children, style, salida = true }: ProveedorProps) {
  // `activo`: con foco y en primer plano (MOT-4). Sin foco o en segundo plano el brillo se detiene donde va; al
  // desmontarse se cancela, para que el bucle no siga corriendo en el hilo de UI.
  const { activo, reducido } = useSenalActiva();
  const brillo = useSharedValue(0);
  const verTexto = (mostrarEtiqueta ?? Boolean(etiqueta)) && Boolean(etiqueta);

  useEffect(() => {
    if (!activo) return;
    brillo.set(0);
    brillo.set(withRepeat(
      withTiming(1, { duration: motionCiclo.brilloEsqueleto, easing: motionEasing.lineal }),
      -1,
      false
    ));
    return () => cancelAnimation(brillo);
  }, [activo, brillo]);

  return (
    <EsqueletoContexto.Provider value={reducido ? null : brillo}>
      <Animated.View
        exiting={salida ? desaparecer() : undefined}
        style={style}
        accessibilityLabel={etiqueta ?? 'Cargando'}
        accessibilityRole="progressbar"
      >
        {children}
        {verTexto ? <Text style={styles.etiqueta}>{etiqueta}</Text> : null}
      </Animated.View>
    </EsqueletoContexto.Provider>
  );
}

interface HuesoProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * El bloque base: `surfaceAlt`, el radio que se le pida y, si algún
 * `ProveedorEsqueleto` lo cubre, un brillo que lo cruza de lado a lado cada
 * `motionCiclo.brilloEsqueleto`. Sin proveedor (o con «reducir movimiento»)
 * se queda fijo a `OPACIDAD_REDUCIDA`, sin animar nada.
 */
export function Hueso({ width = '100%', height, radius: r = radius.sm, style }: HuesoProps) {
  const brillo = useContext(EsqueletoContexto);
  const ancho = useSharedValue(0);

  const estiloBrillo = useAnimatedStyle(() => {
    if (!brillo) return { opacity: 0 };
    const w = ancho.get() || 1;
    return { opacity: 1, transform: [{ translateX: (brillo.get() * 2 - 1) * w }] };
  });

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => {
        ancho.set(e.nativeEvent.layout.width);
      }}
      style={[
        styles.hueso,
        { width, borderRadius: r, opacity: brillo ? 1 : OPACIDAD_REDUCIDA },
        height !== undefined ? { height } : null,
        style,
      ]}
    >
      {brillo ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, estiloBrillo]}>
          <LinearGradient
            colors={brilloEsqueleto}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

interface HuesoTextoProps {
  /** Cuántas líneas: la última siempre más corta, como un párrafo de verdad. */
  lineas?: number;
  anchos?: DimensionValue[];
  alto?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}

const ANCHOS_TEXTO: DimensionValue[] = ['100%', '85%', '60%'];

/** Líneas de texto con anchos distintos: un bloque parejo delata que es relleno, no lo que va a haber ahí. */
export function HuesoTexto({ lineas = 3, anchos = ANCHOS_TEXTO, alto = 14, gap = space.sm, style }: HuesoTextoProps) {
  return (
    <View style={[{ gap }, style]}>
      {Array.from({ length: lineas }, (_, i) => (
        <Hueso key={i} height={alto} width={anchos[Math.min(i, anchos.length - 1)]} />
      ))}
    </View>
  );
}

/** Un título: una sola línea más alta, como un h2/h3. */
export function HuesoTitulo({
  width = '70%',
  style,
}: {
  width?: DimensionValue;
  style?: StyleProp<ViewStyle>;
}) {
  return <Hueso width={width} height={22} style={style} />;
}

/** Un botón: pill del alto táctil de verdad (`md` = 48, `lg` = 58). */
export function HuesoBoton({
  width = '100%',
  size = 'md',
  style,
}: {
  width?: DimensionValue;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
}) {
  return <Hueso width={width} height={size === 'lg' ? 58 : layout.tapMin} radius={radius.pill} style={style} />;
}

/** Un círculo: avatar, ícono grande, anillo de meta. */
export function HuesoCirculo({ diametro = 48, style }: { diametro?: number; style?: StyleProp<ViewStyle> }) {
  return <Hueso width={diametro} height={diametro} radius={diametro / 2} style={style} />;
}

/** Un marco de imagen 16:9, como `MarcoImagen`. */
export function HuesoImagen({ style }: { style?: StyleProp<ViewStyle> }) {
  return <Hueso width="100%" radius={radius.md} style={[styles.imagen, style]} />;
}

interface HuesoTarjetaProps {
  /** Con portada 16:9 arriba, o sin ella (solo texto). */
  imagen?: boolean;
  lineas?: number;
  style?: StyleProp<ViewStyle>;
}

/** Una tarjeta genérica: opcional portada, título y un párrafo corto. La forma que más se repite en listas. */
export function HuesoTarjeta({ imagen = false, lineas = 2, style }: HuesoTarjetaProps) {
  return (
    <View style={[styles.tarjeta, style]}>
      {imagen ? <HuesoImagen /> : null}
      <HuesoTitulo width="60%" />
      <HuesoTexto lineas={lineas} />
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    color: color.textFaint,
    textAlign: 'center',
    marginTop: space.md,
  },
  hueso: {
    backgroundColor: color.surfaceAlt,
    overflow: 'hidden',
  },
  imagen: { aspectRatio: 16 / 9 },
  tarjeta: {
    backgroundColor: color.cardVidrio,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
});
