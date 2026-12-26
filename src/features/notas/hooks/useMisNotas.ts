import { useMemo, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { loadContent } from '@/data/contenido';
import { listarNotas } from '@/data/repos/misNotas';
import { FILTROS_NOTAS, conTituloDeTema, filtrarNotas, type FiltroNotas } from '@/domain/notas';
import { useAuthStore } from '@/estado/useAuthStore';
import { useCarga } from '@/shared/hooks/useCarga';
import type { Nota } from '@/types/notas';
import type { RootStackParams } from '@/types/rutas';

const SIN_NOTAS: Nota[] = [];

/** La pestaña Notas: todas las notas, el filtro y lo que se busca. */
export function useMisNotas() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const user = useAuthStore((s) => s.user);
  const [filtro, setFiltro] = useState<FiltroNotas>('todas');
  const [consulta, setConsulta] = useState('');

  const carga = useCarga(
    async () => {
      if (!user) return SIN_NOTAS;
      const notas = await listarNotas(user.id);
      // Gramática solo se evalúa si alguna nota viene de ahí.
      if (!notas.some((n) => n.origen?.tipo === 'tema')) return notas;
      const titulos = new Map(loadContent().gramatica.temas.map((t) => [t.id, t.titulo]));
      return notas.map((n) => conTituloDeTema(n, titulos));
    },
    [user],
    { alEnfocar: true }
  );

  const notas = carga.datos ?? SIN_NOTAS;
  const visibles = useMemo(() => filtrarNotas(notas, filtro, consulta), [notas, filtro, consulta]);
  const opciones = FILTROS_NOTAS.map((f) => (f.id === 'todas' && notas.length > 0 ? { ...f, label: `${f.label} ${notas.length}` } : f));

  const limpiar = () => {
    setFiltro('todas');
    setConsulta('');
  };

  const abrir = (id: number) => nav.navigate('Nota', { id });
  const nueva = () => nav.navigate('NotaEditar');

  return { abrir, nueva, carga, total: notas.length, visibles, opciones, filtro, setFiltro, consulta, setConsulta, limpiar };
}
