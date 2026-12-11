import { useEffect, useMemo, useState } from 'react';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { nivelMaximo } from '@/domain/gramatica';
import { loadContent } from '@/data/contenido';
import { useUnlockStore } from '@/estado/useUnlockStore';
import { useAuthStore } from '@/estado/useAuthStore';
import { temasConNota } from '@/data/repos/notas';
import { registrarFalla } from '@/services/fallas';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import type { RootStackParams } from '@/types/rutas';
import type { GramaticaTema } from '@/types';

type Nav = NativeStackNavigationProp<RootStackParams>;

/**
 * Gramática: los temas y su avance.
 */
export function useGramatica() {
  const nav = useNavigation<Nav>();
  const enfocada = useIsFocused();
  const reducido = useMovimientoReducido();
  const { gramatica } = loadContent();
  const claves = useUnlockStore((s) => s.claves);
  // Lo que se abre con un anuncio dentro del tema se refleja al volver a la lista, no antes: así el candado se ve abrirse.
  const [clavesVistas, setClavesVistas] = useState(claves);
  const [abierto, setAbierto] = useState<string | null>(null);
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [conNota, setConNota] = useState<ReadonlySet<string>>(() => new Set());
  // Misma pista que el resto de la app, pero más baja: aquí se lee.

  useEffect(() => {
    if (enfocada) setClavesVistas(claves);
  }, [enfocada, claves]);

  // Se relee al volver de un tema: ahí se pudo escribir o borrar una nota.
  useEffect(() => {
    if (!enfocada || usuarioId === null) return;
    let vigente = true;
    temasConNota(usuarioId).then(
      (s) => vigente && setConNota(s),
      (e: unknown) => void registrarFalla(e, 'gramatica:notas')
    );
    return () => {
      vigente = false;
    };
  }, [enfocada, usuarioId]);

  const porBloque = useMemo(() => {
    const m = new Map<string, GramaticaTema[]>();
    for (const t of gramatica.temas) {
      const lista = m.get(t.bloque) ?? [];
      lista.push(t);
      m.set(t.bloque, lista);
    }
    return m;
  }, [gramatica]);
  const niveles = nivelMaximo(gramatica.temas);

  const bloques = Object.entries(gramatica.bloques);
  const abrirTema = (tema: GramaticaTema) => nav.navigate('GramaticaTema', { temaId: tema.id });

  return { nav, reducido, gramatica, clavesVistas, conNota, abierto, setAbierto, porBloque, niveles, bloques, abrirTema };
}
