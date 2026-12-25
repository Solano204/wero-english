import { useEffect, useMemo } from 'react';
import { useDesbloqueo } from '@/estado/useDesbloqueo';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { runOnUI, scrollTo, useAnimatedRef, useSharedValue, type default as Animated } from 'react-native-reanimated';
import { loadContent } from '@/data/contenido';
import { marcarTemaVisto } from '@/data/repos/vistos';
import { useAuthStore } from '@/estado/useAuthStore';
import { sinEsperar } from '@/services/fallas';
import { useTecladoAbierto } from '@/shared/hooks/useTecladoAbierto';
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

  const teclado = useTecladoAbierto();
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);

  // Un tema cerrado con anuncio no cuenta como visto hasta que se abre.
  const legible = tema !== null && (tema.gratis || muro.abierto);
  useEffect(() => {
    if (usuarioId === null || !legible) return;
    sinEsperar(marcarTemaVisto(usuarioId, params.temaId), 'gramatica:visto');
  }, [usuarioId, legible, params.temaId]);

  const hermanos = tema ? gramatica.temas.filter((t) => t.bloque === tema.bloque) : [];
  const lugar = tema ? `Tema ${hermanos.indexOf(tema) + 1} de ${hermanos.length}` : undefined;

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const yEjercicios = useSharedValue(0);
  const irAEjercicios = () => {
    runOnUI((animado: boolean) => {
      scrollTo(scrollRef, 0, yEjercicios.get(), animado);
    })(!reducido);
  };

  return { nav, gramatica, reducido, scrollY, scrollRef, yEjercicios, irAEjercicios, teclado, lugar, tema, muro };
}
