import { createNavigationContainerRef, StackActions } from '@react-navigation/native';
import type { MainTabParams, RootStackParams } from '@/types/rutas';

/**
 * Referencia global de navegación.
 * La necesitan las notificaciones, que llegan fuera del árbol de React.
 */
export const navigationRef = createNavigationContainerRef<RootStackParams>();

export function navigate<T extends keyof RootStackParams>(
  name: T,
  params?: RootStackParams[T]
): void {
  if (!navigationRef.isReady()) return;
  // navigate está sobrecargado y TypeScript no puede estrechar el tipo
  // con un genérico abierto, así que hay que pasar por unknown.
  const go = navigationRef.navigate as unknown as (
    n: string,
    p?: object
  ) => void;
  go(name, params as object | undefined);
}

/** Cierra lo que haya encima y muestra una pestaña. Con `navigate('Main')` se apilaría otra copia de las pestañas. */
export function volverAPestana(pestana: keyof MainTabParams): void {
  if (navigationRef.isReady()) navigationRef.dispatch(StackActions.popTo('Main', { screen: pestana }));
}
