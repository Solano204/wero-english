import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BottomTabBar,
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming } from 'react-native-reanimated';
import { InicioScreen } from '@/features/inicio/screens/InicioScreen';
import { color, font, shadow, space, motionDuration, motionEasing } from '@/theme';
import { AdBar, Icon, Presionable, type IconName } from '@/shared/ui';
import { PildoraLiquida } from '@/app/navegacion/PildoraLiquida';
import * as haptics from '@/services/haptics';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MainTabParams } from '@/types/rutas';
import { limitePorPantalla } from './limitePantalla';

const Tab = createBottomTabNavigator<MainTabParams>();

/** Cinco pestañas, cada una con una sola pantalla. Progreso y Ajustes se abren desde Inicio. */
const ICONO: Record<keyof MainTabParams, IconName> = {
  Inicio: 'home',
  Speak: 'microphone',
  Explore: 'book',
  Practice: 'grid',
  Notas: 'note',
};

/** Las pestañas en el orden en que se dibujan: el índice que la barra reporta como activo. */
const ORDEN_PESTANAS: string[] = Object.keys(ICONO);

/** Cada pestaña presiona igual que el resto de la app, sin el ripple de Android que traen las props. */
function BotonPestana({ href: _href, onPress, ...props }: BottomTabBarButtonProps) {
  return (
    <Presionable
      {...props}
      android_ripple={null}
      onPress={(e) => {
        // Solo un cambio de pestaña da háptico: tocar la que ya está abierta no.
        if (!props['aria-selected']) haptics.tapLight();
        onPress?.(e);
      }}
    />
  );
}

/**
 * Ícono de pestaña. Un cambio de color solo se nota poco sobre tinta, así que el
 * ícono de la pestaña que se vuelve activa hace 1 → 1.12 → 1 en el hilo de UI. La
 * píldora que dice dónde estás no vive aquí: la pinta `PildoraLiquida` en el
 * fondo de la barra y se desliza entre pestañas.
 */
interface IconoProps {
  nombre: IconName;
  /** El `focused` con el que React Navigation pinta esta copia: cada ícono se dibuja dos veces (activa e inactiva) y este valor no cambia. */
  activo: boolean;
  tint: string;
  /** Posición de la pestaña: la que se vuelve activa es la que pulsa. */
  indice: number;
}

function Icono({ nombre, activo, tint, indice }: IconoProps) {
  const reducido = useMovimientoReducido();
  const enfocada = useContext(IndicePestana) === indice;
  const escala = useSharedValue(1);
  const montado = useRef(false);

  useEffect(() => {
    // Al montar no hay pulso: solo cuando la pestaña se vuelve la activa.
    if (!montado.current) {
      montado.current = true;
      return;
    }
    if (!enfocada || !activo || reducido) return;
    escala.set(withSequence(
      withTiming(1.12, { duration: motionDuration.rapido, easing: motionEasing.entrar }),
      withTiming(1, { duration: motionDuration.rapido, easing: motionEasing.entrar })
    ));
  }, [enfocada, activo, reducido, escala]);

  const simbolo = useAnimatedStyle(() => ({
    transform: [{ scale: escala.get() }],
  }));

  return (
    <View style={styles.icon}>
      <Animated.View style={simbolo}>
        <Icon name={nombre} size="lg" color={tint} />
      </Animated.View>
    </View>
  );
}

/** El fondo blanco de la barra, con la píldora que se desliza hasta la pestaña activa. */
function FondoBarra() {
  const indice = useContext(IndicePestana);
  const [ancho, setAncho] = useState(0);
  return (
    <View style={styles.fondo} onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
      <PildoraLiquida indice={indice} total={Object.keys(ICONO).length} ancho={ancho} arriba={ARRIBA_PILDORA} />
    </View>
  );
}

/** Pestaña activa, para que la píldora del fondo sepa a dónde deslizarse. */
const IndicePestana = createContext(0);

/**
 * Barra por defecto de React Navigation, más la pestaña activa por contexto. La
 * píldora vive en el fondo (detrás de los íconos) y desde ahí no recibe props.
 */
function BarraLiquida(props: BottomTabBarProps) {
  return (
    <IndicePestana.Provider value={props.state.index}>
      <BottomTabBar {...props} />
    </IndicePestana.Provider>
  );
}

/**
 * Dónde empieza el ícono contando desde el borde de arriba de la barra: el paddingTop
 * de la barra (`sm`), el del ítem (`xs`) y el `padding: 5` que React Navigation le
 * pone al botón de cada pestaña (variante uikit).
 */
const PADDING_BOTON_PESTANA = 5;
/** Alto de la barra sin el hueco de abajo: ícono, etiqueta y su aire. */
const ALTO_BARRA = 64;
const ARRIBA_PILDORA = space.sm + space.xs + PADDING_BOTON_PESTANA;

/*
 * Lo que la barra le pide a cada pestaña, fuera del componente: las mismas funciones en cada render del navegador
 * (antes, `screenOptions` creaba un fondo y un ícono nuevos por pestaña cada vez).
 */
const barraDePestanas = (props: BottomTabBarProps) => <BarraLiquida {...props} />;
const fondoDeBarra = () => <FondoBarra />;
const iconoDe = (nombre: keyof MainTabParams) =>
  function IconoPestana({ color: tint, focused }: { color: string; focused: boolean }) {
    return <Icono nombre={ICONO[nombre]} activo={focused} tint={tint} indice={ORDEN_PESTANAS.indexOf(nombre)} />;
  };
const ICONO_DE_PESTANA: Record<string, ReturnType<typeof iconoDe>> = Object.fromEntries(
  ORDEN_PESTANAS.map((nombre) => [nombre, iconoDe(nombre as keyof MainTabParams)])
);

export function TabNavigator() {
  const insets = useSafeAreaInsets();
  // Con la barra de navegación de Android oculta (useBarraOculta) el inset es 0 y queda un respiro mínimo bajo las etiquetas.
  const abajo = Math.max(insets.bottom, space.sm);
  const estiloBarra = [styles.bar, { height: ALTO_BARRA + abajo, paddingBottom: abajo }];

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Tab.Navigator
      initialRouteName="Inicio"
      screenLayout={limitePorPantalla}
      tabBar={barraDePestanas}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: estiloBarra,
        tabBarBackground: fondoDeBarra,
        tabBarActiveTintColor: color.barraActivo,
        tabBarInactiveTintColor: color.barraInactivo,
        tabBarLabelStyle: styles.label,
        tabBarItemStyle: styles.item,
        tabBarButton: BotonPestana,
        tabBarIcon: ICONO_DE_PESTANA[route.name],
      })}
    >
      {/* Solo Inicio se evalúa al abrir: las demás cargan su código la primera vez que se tocan. */}
      <Tab.Screen name="Inicio" component={InicioScreen} options={{ title: 'Inicio' }} />
      <Tab.Screen
        name="Speak"
        getComponent={() => require('@/features/hablar/screens/HablarInicioScreen').HablarInicioScreen}
        options={{ title: 'Hablar' }}
      />
      <Tab.Screen
        name="Explore"
        getComponent={() => require('@/features/vocabulario/screens/ExploreScreen').ExploreScreen}
        options={{ title: 'Vocabulario' }}
      />
      <Tab.Screen
        name="Practice"
        getComponent={() => require('@/features/practicar/screens/PracticeScreen').PracticeScreen}
        options={{ title: 'Practicar' }}
      />
      <Tab.Screen
        name="Notas"
        getComponent={() => require('@/features/notas/screens/NotasScreen').NotasScreen}
        options={{ title: 'Notas' }}
      />
      </Tab.Navigator>

      {/* La barra va DEBAJO del tab bar, nunca encima. Tapar la
          navegación con un anuncio es de las formas más rápidas de
          perder a alguien. */}
      <AdBar bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 0,
    backgroundColor: color.surface,
    paddingTop: space.sm,
    ...shadow.raised,
  },
  fondo: { flex: 1, backgroundColor: color.surface },
  label: {
    fontSize: font.size.mini,
    fontFamily: font.family.bodyStrong,
    marginTop: space.xs,
  },
  item: { paddingTop: space.xs },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 52,
    height: 30,
  },
});
