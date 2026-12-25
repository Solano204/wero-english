import React, { type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { CACHE_IMAGEN, imageSource } from '@/services/media';
import { color, gradiente, radius, space } from '@/theme';
import { Presionable } from './Presionable';

interface Props {
  children: ReactNode;
  onPress?: () => void;
  /** Toque largo, para acciones secundarias (p. ej. oír algo sin abrir la tarjeta). */
  onLongPress?: () => void;
  style?: ViewStyle;
  /**
   * Id de degradado para las tarjetas que hacen de portada: una
   * categoría, un juego, un mundo. Sin esto la tarjeta es blanca lisa.
   */
  portada?: keyof typeof gradiente | string;
  /**
   * Alto del hueco de portada. Cuando viene, la tarjeta reserva esa
   * franja arriba SIEMPRE, exista la imagen o no (sin imagen se ve el
   * degradado del mundo, sin letras). Si el alto cambiara según haya
   * archivo, la lista entera se reacomodaría el día que metas las
   * imágenes.
   */
  altoPortada?: number;
  /**
   * Ruta de la imagen de portada, tipo 'img/mundos/calle.webp'.
   *
   * Si el archivo no existe, la tarjeta se queda con su degradado y no
   * pasa nada. Así se pueden ir metiendo las imágenes de una en una sin
   * que la pantalla se vea rota mientras tanto, que es el estado en el
   * que va a vivir esto durante semanas.
   */
  imagen?: string | null;
  /** Lo que lee el lector de pantalla cuando la tarjeta es tocable: sin él lee su contenido. */
  accessibilityLabel?: string;
  /** Menos aire por dentro (`md` de padding y `sm` de gap), para teléfonos donde cada dp cuenta. */
  compacta?: boolean;
  /** El cuerpo y su contenido llenan el alto que se le dé con `style.height`: una carta de mazo mide siempre lo mismo. */
  llena?: boolean;
}

/** La tarjeta de la app: blanca, plana y de esquinas redondas. Sin borde ni sombra: la separa el fondo de la pantalla. */
export function Card({
  children,
  onPress,
  onLongPress,
  style,
  portada,
  imagen,
  altoPortada,
  accessibilityLabel,
  compacta = false,
  llena = false,
}: Props) {
  const [imagenFallo, setImagenFallo] = React.useState(false);

  const fuente = imagen && !imagenFallo ? imageSource(imagen) : null;
  const colores = portada ? gradiente[portada] ?? gradiente.neutro : null;

  const body = (
    <View style={[styles.card, compacta && styles.compacta, llena && styles.llena, style]}>
      {fuente ? (
        <Image
          source={fuente}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy={CACHE_IMAGEN}
          recyclingKey={imagen}
          onError={() => setImagenFallo(true)}
        />
      ) : colores ? (
        <LinearGradient
          colors={[colores[0], colores[1]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {colores || fuente ? <View style={styles.velo} /> : null}

      {altoPortada ? <View style={{ height: altoPortada }} /> : null}

      {children}
    </View>
  );

  if (!onPress && !onLongPress) return body;

  return (
    <Presionable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {body}
    </Presionable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: color.cardVidrio,
    overflow: 'hidden',
    padding: space.lg,
    gap: space.md,
  },
  compacta: { padding: space.md, gap: space.sm },
  llena: { flex: 1 },
  velo: { ...StyleSheet.absoluteFill, backgroundColor: color.veloPortada },
});
