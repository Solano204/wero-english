import { startTransition, useEffect, useRef, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getDominadas, getWorldCounts, type Dominadas } from '@/data/repos/estadisticas';
import { contarComunidad } from '@/data/repos/comunidad';
import { searchEntries } from '@/data/repos/frases';
import { useCarga } from '@/shared/hooks/useCarga';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { loadContent } from '@/data/contenido';
import type { Entry } from '@/types';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Cuánto se espera sin teclear antes de buscar. */
const ESPERA_BUSQUEDA_MS = 150;

interface DatosMundos {
  dominadas: Dominadas;
  porMundo: Record<string, { total: number; vistas: number; dominadas: number }>;
  comunidad: { total: number; vistas: number };
}

/**
 * Explorar: los mundos del catálogo y su avance.
 */
export function useExplorar() {
  const nav = useNavigation<Nav>();
  const user = useAuthStore((s) => s.user);
  const filter = useSettingsStore((s) => s.filter);
  const content = loadContent();

  const [term, setTerm] = useState('');
  const [results, setResults] = useState<Entry[]>([]);

  const cargaMundos = useCarga(
    async (): Promise<DatosMundos> => {
      if (!user) return { dominadas: { dominadas: 0, total: 0 }, porMundo: {}, comunidad: { total: 0, vistas: 0 } };
      const [dominadas, porMundo, comunidad] = await Promise.all([
        getDominadas(user.id, filter()),
        getWorldCounts(user.id, filter()),
        contarComunidad(user.id, filter()),
      ]);
      return { dominadas, porMundo, comunidad };
    },
    [user, filter],
    { alEnfocar: true }
  );

  // Se busca cuando se deja de teclear (no en cada tecla), y una respuesta vieja nunca pisa a
  // la de lo último que se escribió.
  const pedida = useRef(0);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (espera.current) clearTimeout(espera.current);
    },
    []
  );
  const buscar = (t: string) => {
    setTerm(t);
    const id = ++pedida.current;
    if (espera.current) clearTimeout(espera.current);
    if (t.trim().length < 2) {
      setResults([]);
      return;
    }
    espera.current = setTimeout(() => {
      searchEntries(t, filter(), 30)
        .then((r) => {
          // Los resultados entran como transición: si el usuario sigue tecleando, el campo no espera a la lista.
          if (id === pedida.current) startTransition(() => setResults(r));
        })
        .catch(() => undefined);
    }, ESPERA_BUSQUEDA_MS);
  };
  const abrir = (e: Entry) => nav.navigate('Detail', { entryId: e.id });

  const mundos = ([...content.packs.mundos].sort((a, b) => a.orden - b.orden));
  const buscando = term.trim().length >= 2;

  return { nav, term, results, cargaMundos, buscar, abrir, mundos, buscando };
}
