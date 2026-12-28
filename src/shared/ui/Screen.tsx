import React, { useContext, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type ScrollViewProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedScrollHandler, type AnimatedRef, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { Vidrio } from '@/shared/ui/Vidrio';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { aparecer, color, desaparecer, layout, space } from '@/theme';
import { conFinalAsync } from '@/shared/utils/conFinal';

interface Props {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  style?: ViewStyle;
  /** Contenido fijo abajo, fuera del scroll. */
  footer?: ReactNode;
  /** El anuncio de una pantalla de lista, fijo hasta abajo. Solo fuera de las pestañas y sin footer: nunca junto a un botón. */
  banner?: ReactNode;
  /**
   * Flota sobre el contenido, justo encima del footer, sin ocupar lugar: aparecer o irse no
   * mueve nada. Solo sus hijos reciben toques. Sin footer, se apoya en el borde de abajo.
   * Pasa `null` (no `undefined`) mientras no haya nada que mostrar: así el lugar ya está medido
   * para cuando aparezca.
   */
  flotante?: ReactNode;
  /** Luz de escena detrás del contenido (p. ej. la aurora de Practicar). No recibe toques. */
  fondo?: ReactNode;
  /** Encabezado que flota sobre el scroll (p. ej. el título que se comprime). Recibe toques solo en sus hijos. */
  encabezado?: ReactNode;
  /** Si viene, el scroll escribe aquí su desplazamiento en el hilo de UI, sin pasar por JS. */
  scrollY?: SharedValue<number>;
  /** Con `scrollY`: para mover el scroll desde la pantalla con `scrollTo` de Reanimated (llevar algo a la vista). */
  scrollRef?: AnimatedRef<Animated.ScrollView>;
  /** Con `scrollY`: se pone en 0 cuando el dedo toma el scroll, para que una animación de scroll de la pantalla lo suelte. */
  soltarScroll?: SharedValue<number>;
  /** Jalar para refrescar: la pantalla recarga sin esqueleto. Solo con `scroll`. */
  alRefrescar?: () => Promise<unknown>;
  /** Dónde aparece el indicador desde el borde de arriba (debajo de un encabezado flotante). */
  desfaseRefresco?: number;
  /**
   * Fundido cruzado de una carga, para pantallas que pintan su propio esqueleto (no por
   * `<Carga>`): `esqueleto` en la pantalla con huesos (su cuerpo sale con fundido) y
   * `contenido` en la pantalla real (su cuerpo entra con fundido). Solo cuando el
   * esqueleto sí se vio: una carga rápida no se anima. Solo aplica sin `scroll`.
   */
  transicionCarga?: 'esqueleto' | 'contenido';
}

interface PropsScrollAnimado extends ScrollViewProps {
  y: SharedValue<number>;
  refScroll?: AnimatedRef<Animated.ScrollView>;
  soltar?: SharedValue<number>;
}

/** Scroll que publica su desplazamiento en un valor compartido. Solo existe si una pantalla lo pide. */
function ScrollAnimado({ y, refScroll, soltar, ...props }: PropsScrollAnimado) {
  const alDesplazar = useAnimatedScrollHandler({
    onScroll: (e) => {
      y.set(e.contentOffset.y);
    },
    onBeginDrag: () => {
      if (soltar) soltar.set(0);
    },
  });
  return <Animated.ScrollView {...props} ref={refScroll} onScroll={alDesplazar} scrollEventThrottle={16} />;
}

/**
 * Contenedor de pantalla. Centraliza el fondo, el safe area y el padding
 * para que ninguna pantalla los redefina y se vean distintas entre sí.
 *
 * Por omisión respeta arriba Y abajo. El borde de abajo importa más de
 * lo que parece: en teléfonos con navegación por gestos, la franja del
 * gesto se come los últimos 20 px, y ahí es justo donde vive el botón
 * principal de media app. Sin este margen el usuario toca el botón y le
 * responde el sistema.
 */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top', 'bottom'],
  style,
  footer,
  banner,
  flotante,
  fondo,
  encabezado,
  scrollY,
  scrollRef,
  soltarScroll,
  alRefrescar,
  desfaseRefresco = 0,
  transicionCarga,
}: Props) {
  const inner: ViewStyle = padded ? { padding: layout.screenPad } : {};
  // Para apoyar `flotante` en el borde de arriba del footer: alto de la pantalla menos dónde empieza el footer.
  const [altoRaiz, setAltoRaiz] = useState(0);
  const [inicioFooter, setInicioFooter] = useState<number | null>(null);
  const [refrescando, setRefrescando] = useState(false);
  const refrescar = async () => {
    if (!alRefrescar) return;
    setRefrescando(true);
    await conFinalAsync(async () => {
      await alRefrescar();
    }, () => {
      setRefrescando(false);
    });
  };
  const refreshControl = alRefrescar ? (
    <RefreshControl
      refreshing={refrescando}
      onRefresh={refrescar}
      tintColor={color.accent}
      colors={[color.accent]}
      progressBackgroundColor={color.surface}
      progressViewOffset={desfaseRefresco}
    />
  ) : undefined;

  /*
   * Hueco de las barras de abajo.
   *
   * La barra de pestañas FLOTA sobre el contenido, así que la última
   * tarjeta de cualquier lista quedaba debajo de ella y no se podía
   * leer ni tocar. El scroll tiene que terminar por encima.
   *
   * `BottomTabBarHeightContext` devuelve undefined fuera de las
   * pestañas, que es justo lo que hace falta: un detalle o un juego se
   * abren en el Stack, tapan las pestañas y no deben reservar ese hueco
   * ni dejar un agujero muerto al final.
   *
   * Se usa el contexto y no `useBottomTabBarHeight()` porque ese lanza
   * si no hay pestañas, y este componente se usa en las dos
   * situaciones.
   */
  const altoPestanas = useContext(BottomTabBarHeightContext) ?? 0;
  const { top: insetArriba, bottom: insetAbajo } = useSafeAreaInsets();
  // Con footer no hace falta el colchón de las pestañas: el footer ya reserva su propio espacio fijo
  // abajo (no flota sobre el scroll), y sumarlo aquí solo le roba altura al contenido de en medio. Sí
  // queda un respiro: sin él, la última tarjeta termina pegada al borde del footer y parece tapada.
  const huecoAbajo = footer
    ? space.lg
    : altoPestanas > 0
      ? altoPestanas + insetAbajo + space.xl
      : space.xxxl;
  // Dentro de las pestañas el hueco va al final y ninguna pantalla lo puede pisar con su `style` (Phrasal lo ponía en 0
  // y su lista acababa debajo de la barra). Sin scroll propio, la lista de adentro ya trae su respiro y se corta justo en la barra. Fuera de las pestañas, un juego sí puede quitarlo (`paddingBottom: 0`).
  const reservaPestanas = altoPestanas > 0 && !footer ? { paddingBottom: scroll ? huecoAbajo : huecoAbajo - space.xl } : null;

  return (
    // Nunca el `SafeAreaView` de la librería: nace sin margen, lo recibe después por el hilo de JS y, con ese hilo ocupado,
    // la pantalla abría metida bajo la barra de estado. Del contexto, el margen ya está en el primer dibujado.
    <View
      style={{
        ...styles.safe,
        paddingTop: edges.includes('top') ? insetArriba : 0,
        paddingBottom: edges.includes('bottom') ? insetAbajo : 0,
      }}
      onLayout={flotante !== undefined ? (e) => setAltoRaiz(e.nativeEvent.layout.height) : undefined}
    >
      {fondo}
      {scroll ? (
        scrollY ? (
          <ScrollAnimado
            y={scrollY}
            refScroll={scrollRef}
            soltar={soltarScroll}
            style={styles.flex}
            contentContainerStyle={[inner, { paddingBottom: huecoAbajo }, style, reservaPestanas]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
          >
            {children}
          </ScrollAnimado>
        ) : (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[inner, { paddingBottom: huecoAbajo }, style, reservaPestanas]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        )
      ) : transicionCarga ? (
        // La llave fuerza a montar un cuerpo nuevo al pasar de esqueleto a contenido: así
        // corren a la vez la salida del uno y la entrada del otro.
        <Animated.View
          key={transicionCarga}
          entering={transicionCarga === 'contenido' ? aparecer() : undefined}
          exiting={transicionCarga === 'esqueleto' ? desaparecer() : undefined}
          style={[styles.flex, inner, { paddingBottom: huecoAbajo }, style, reservaPestanas]}
        >
          {children}
        </Animated.View>
      ) : (
        <View style={[styles.flex, inner, { paddingBottom: huecoAbajo }, style, reservaPestanas]}>
          {children}
        </View>
      )}
      {encabezado ? (
        <View style={styles.encabezado} pointerEvents="box-none">
          {encabezado}
        </View>
      ) : null}
      {footer ? (
        <View
          style={[
            styles.footer,
            altoPestanas > 0
              ? { paddingBottom: altoPestanas + insetAbajo + space.md }
              : edges.includes('bottom')
                ? // El vidrio baja hasta la orilla: sin esto el área segura quedaba como una franja de otro tono.
                  { marginBottom: -insetAbajo, paddingBottom: space.lg + insetAbajo }
                : null,
          ]}
          onLayout={flotante !== undefined ? (e) => setInicioFooter(e.nativeEvent.layout.y) : undefined}
        >
          <Vidrio />
          {footer}
        </View>
      ) : null}
      {ANUNCIOS_ACTIVOS ? banner : null}
      {flotante && (!footer || (inicioFooter !== null && altoRaiz > 0)) ? (
        <View
          style={[styles.flotante, { bottom: footer && inicioFooter !== null ? altoRaiz - inicioFooter : 0 }]}
          pointerEvents="box-none"
        >
          {flotante}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg, overflow: 'hidden' },
  flex: { flex: 1 },
  encabezado: { position: 'absolute', top: 0, left: 0, right: 0 },
  flotante: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingBottom: space.sm },
  footer: {
    paddingHorizontal: layout.screenPad,
    paddingTop: space.md,
    paddingBottom: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
    overflow: 'hidden',
  },
});
