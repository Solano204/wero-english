import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { blur, color } from '@/theme';

/**
 * El vidrio escarchado, por plataforma.
 *
 * En iOS el desenfoque es real. En Android no existe: `expo-blur` sin `blurTarget` solo pinta un tinte gris
 * translúcido, así que una superficie «de vidrio» dejaba leer lo de atrás (el texto de las tarjetas bajo la barra de
 * pestañas) y cobraba una vista nativa sin dar efecto. Por eso en Android toda superficie de vidrio es opaca.
 */
const HAY_DESENFOQUE = Platform.OS === 'ios';

/**
 * El fondo de una tarjeta de vidrio: translúcido donde hay desenfoque detrás, opaco donde no. En Android, además, una
 * superficie translúcida con sombra (`elevation`) deja ver el hueco de la sombra como una banda clara.
 */
export const FONDO_VIDRIO = HAY_DESENFOQUE ? color.cardVidrioTranslucido : color.cardVidrio;

interface DesenfoqueProps {
  intensidad?: number;
}

/** Solo el desenfoque, para ponerlo bajo el contenido de una superficie que ya trae su fondo. En Android no dibuja nada. */
export function Desenfoque({ intensidad = blur.medio }: DesenfoqueProps) {
  if (!HAY_DESENFOQUE) return null;
  return <BlurView intensity={intensidad} tint="light" style={StyleSheet.absoluteFill} />;
}

interface VidrioProps extends DesenfoqueProps {
  /** El velo translúcido que va sobre el desenfoque (iOS). */
  velo?: string;
  /** El fondo en Android, donde no hay desenfoque: opaco, o casi (el muro deja adivinar que hay algo detrás). */
  solido?: string;
}

/** El fondo completo de una barra o un encabezado flotante: desenfoque y velo en iOS, superficie opaca en Android. */
export function Vidrio({ intensidad = blur.medio, velo = color.veloBarra, solido = color.bgAlto }: VidrioProps) {
  if (!HAY_DESENFOQUE) return <View style={[StyleSheet.absoluteFill, { backgroundColor: solido }]} />;
  return (
    <>
      <BlurView intensity={intensidad} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: velo }]} />
    </>
  );
}
