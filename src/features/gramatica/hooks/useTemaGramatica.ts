import { useMemo } from 'react';
import { useDesbloqueo } from '@/estado/useDesbloqueo';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSharedValue } from 'react-native-reanimated';
import { loadContent } from '@/data/contenido';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

type R = RouteProp<RootStackParams, 'GramaticaTema'>;

/**
 * Un tema de gramática: su contenido y el desbloqueo. Gramática es solo de lectura: no suena nada.
 */
export function useTemaGramatica() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<R>();
  const { gramatica } = loadContent();
  const reducido = useMovimientoReducido();
  const scrollY = useSharedValue(0);

  const tema = useMemo(
    () => gramatica.temas.find((t) => t.id === params.temaId) ?? null,
    [gramatica, params.temaId]
  );
  const muro = useDesbloqueo('gramatica', params.temaId);

  /** Posición dentro de su bloque: decide si necesita anuncio. */
  const posicion = useMemo(() => {
    if (!tema) return 0;
    return gramatica.temas.filter((t) => t.bloque === tema.bloque).findIndex((t) => t.id === tema.id);
  }, [gramatica, tema]);

  return { nav, gramatica, reducido, scrollY, tema, muro, posicion };
}
