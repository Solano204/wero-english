import React from 'react';
import { ActivityIndicator } from 'react-native';
import { color } from '@/theme';

/** El indicador de «trabajando» dentro de un botón o del arranque: la única puerta a ActivityIndicator fuera de Button. */
export function Girando({ tinte = color.primario }: { tinte?: string }) {
  return <ActivityIndicator size="small" color={tinte} />;
}
