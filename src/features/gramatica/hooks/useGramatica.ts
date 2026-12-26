import { useEffect, useMemo, useState } from 'react';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { nivelMaximo } from '@/domain/gramatica';
import { loadContent } from '@/data/contenido';
import { useUnlockStore } from '@/estado/useUnlockStore';
import { useAuthStore } from '@/estado/useAuthStore';
import { temasConNota } from '@/data/repos/misNotas';
import { getTemasVistos } from '@/data/repos/vistos';
import { normalizeAnswer } from '@/domain/texto';
import { registrarFalla } from '@/services/fallas';
import { useCarga } from '@/shared/hooks/useCarga';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import type { RootStackParams } from '@/types/rutas';
import type { GramaticaTema } from '@/types';

const NINGUNO: ReadonlySet<string> = new Set();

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
  const [consulta, setConsulta] = useState('');

  useEffect(() => {
    if (enfocada) setClavesVistas(claves);
  }, [enfocada, claves]);

  // Se relee al volver de un tema: ahí se marcó como visto y se pudo escribir o borrar una nota.
  const carga = useCarga(
    async () => {
      if (usuarioId === null) return { conNota: NINGUNO, vistos: NINGUNO };
      const [conNota, vistos] = await Promise.all([temasConNota(usuarioId), getTemasVistos(usuarioId)]).catch((e: unknown) => {
        void registrarFalla(e, 'gramatica:avance');
        throw e;
      });
      return { conNota, vistos };
    },
    [usuarioId],
    { alEnfocar: true }
  );
  const conNota = carga.datos?.conNota ?? NINGUNO;
  const vistos = carga.datos?.vistos ?? NINGUNO;
  // Mientras no se sabe cuántos lleva no se dice «0 vistos».
  const hayVistos = carga.datos !== null;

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

  const totalVistos = hayVistos ? gramatica.temas.filter((t) => vistos.has(t.id)).length : null;

  // Al buscar solo quedan los bloques con algún tema que coincide, abiertos y con esos temas.
  const buscado = normalizeAnswer(consulta);
  const coincide = (t: GramaticaTema) => normalizeAnswer(`${t.titulo} ${t.gancho}`).includes(buscado);
  const bloques = Object.entries(gramatica.bloques)
    .map(([clave, bloque]) => {
      const temas = porBloque.get(clave) ?? [];
      return {
        clave,
        ...bloque,
        total: temas.length,
        vistos: hayVistos ? temas.filter((t) => vistos.has(t.id)).length : null,
        temas: buscado ? temas.filter(coincide) : temas,
      };
    })
    .filter((b) => !buscado || b.temas.length > 0);
  const abrirTema = (tema: GramaticaTema) => nav.navigate('GramaticaTema', { temaId: tema.id });

  return { nav, reducido, gramatica, clavesVistas, conNota, vistos, totalVistos, esperando: carga.demora, consulta, setConsulta, buscando: buscado.length > 0, abierto, setAbierto, niveles, bloques, abrirTema };
}
