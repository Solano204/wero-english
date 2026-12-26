import { useCallback, useEffect, useState } from 'react';
import { useNavigation, usePreventRemove, type NavigationAction } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { crearNota, editarNota } from '@/data/repos/misNotas';
import { borradorVacio, mismoBorrador, tieneContenido, tipoDeNota } from '@/domain/notas';
import { useAuthStore } from '@/estado/useAuthStore';
import { registrarFalla } from '@/services/fallas';
import type { BorradorNota, Nota, OrigenNota } from '@/types/notas';
import type { RootStackParams } from '@/types/rutas';

interface Opciones {
  /** La nota que se edita, ya leída; sin ella, una nueva. */
  nota?: Nota;
  origen?: OrigenNota;
  /** Cuánto se queda a la vista «Nota guardada» antes de cerrar. */
  esperaMs?: number;
}

type Estado = 'editando' | 'guardando' | 'guardada' | 'error';

const soloBorrador = ({ titulo, texto, etiquetas, origen }: Nota): BorradorNota => ({ titulo, texto, etiquetas, origen });

/** Lo que se escribe en una nota, nueva o de antes. Salir con cambios sin guardar pregunta primero, por donde sea que se salga. */
export function useEditorNota({ nota, origen, esperaMs = 0 }: Opciones) {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [inicial] = useState<BorradorNota>(() => (nota ? soloBorrador(nota) : borradorVacio(origen)));
  const [borrador, setBorrador] = useState(inicial);
  const [estado, setEstado] = useState<Estado>('editando');

  const conCambios = !mismoBorrador(inicial, borrador);
  const puedeGuardar = tieneContenido(borrador) && estado !== 'guardando' && estado !== 'guardada';

  // Lo que se iba a hacer al salir, mientras se pregunta.
  const [salida, setSalida] = useState<NavigationAction | null>(null);
  usePreventRemove(conCambios && estado !== 'guardada', ({ data }) => setSalida(data.action));
  const seguir = useCallback(() => setSalida(null), []);
  const salir = () => {
    if (salida) nav.dispatch(salida);
  };

  useEffect(() => {
    if (estado !== 'guardada') return;
    const reloj = setTimeout(() => nav.goBack(), esperaMs);
    return () => clearTimeout(reloj);
  }, [estado, esperaMs, nav]);

  const cambiar = (parte: Partial<BorradorNota>) => setBorrador((b) => ({ ...b, ...parte }));

  const alternarEtiqueta = (etiqueta: string) =>
    setBorrador((b) => ({
      ...b,
      etiquetas: b.etiquetas.includes(etiqueta) ? b.etiquetas.filter((e) => e !== etiqueta) : [...b.etiquetas, etiqueta],
    }));

  const guardar = async () => {
    if (usuarioId === null || !puedeGuardar) return;
    // Sin cambios no hay nada que escribir: la fecha de edición se queda como estaba.
    if (nota && !conCambios) {
      nav.goBack();
      return;
    }
    setEstado('guardando');
    try {
      const quedo = nota === undefined ? (await crearNota(usuarioId, borrador, Date.now(), tipoDeNota(inicial.origen))) !== null : await editarNota(usuarioId, nota.id, borrador);
      setEstado(quedo ? 'guardada' : 'error');
    } catch (e) {
      void registrarFalla(e, 'notas:guardar');
      setEstado('error');
    }
  };

  return { nav, borrador, estado, puedeGuardar, cambiar, alternarEtiqueta, guardar, aviso: { visible: salida !== null, onSeguir: seguir, onSalir: salir } };
}
