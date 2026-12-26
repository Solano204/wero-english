import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { notasDeTema } from '@/data/repos/misNotas';
import { origenDeTema } from '@/domain/notas';
import { useAuthStore } from '@/estado/useAuthStore';
import { useCarga } from '@/shared/hooks/useCarga';
import type { GramaticaTema } from '@/types';
import type { RootStackParams } from '@/types/rutas';

/** Las notas de un tema: se releen al volver de escribir, editar o borrar una. */
export function useNotasTema(tema: GramaticaTema) {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const carga = useCarga(async () => (usuarioId === null ? [] : notasDeTema(usuarioId, tema.id)), [usuarioId, tema.id], { alEnfocar: true });

  const abrir = (id: number) => nav.navigate('Nota', { id });
  const nueva = () => nav.navigate('NotaRapida', { origen: origenDeTema(tema) });

  return { carga, abrir, nueva };
}
