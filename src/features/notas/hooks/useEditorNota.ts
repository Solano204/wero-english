import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { loadContent } from '@/data/contenido';
import { crearNota, editarNota, getNota } from '@/data/repos/misNotas';
import { borradorVacio, conTituloDeTema, mismoBorrador, tieneContenido } from '@/domain/notas';
import { useAuthStore } from '@/estado/useAuthStore';
import { registrarFalla } from '@/services/fallas';
import type { BorradorNota, Nota, OrigenNota } from '@/types/notas';
import type { RootStackParams } from '@/types/rutas';

interface Opciones {
  /** La nota que se edita; sin ella, una nueva. */
  id?: number;
  origen?: OrigenNota;
  /** Cuánto se queda a la vista «Nota guardada» antes de cerrar. */
  esperaMs?: number;
}

type Estado = 'editando' | 'guardando' | 'guardada' | 'error';

const soloBorrador = ({ titulo, texto, etiquetas, origen }: Nota): BorradorNota => ({ titulo, texto, etiquetas, origen });

/** Lo que se escribe en una nota, nueva o de antes. Salir con cambios sin guardar pregunta primero, por donde sea que se salga. */
export function useEditorNota({ id, origen, esperaMs = 0 }: Opciones) {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const [nota, setNota] = useState<Nota | null>(null);
  const [inicial, setInicial] = useState<BorradorNota | null>(() => (id === undefined ? borradorVacio(origen) : null));
  const [borrador, setBorrador] = useState<BorradorNota>(() => borradorVacio(origen));
  const [estado, setEstado] = useState<Estado>('editando');

  useEffect(() => {
    if (id === undefined || usuarioId === null) return;
    let vigente = true;
    getNota(usuarioId, id).then(
      (n) => {
        if (!vigente) return;
        if (!n) {
          nav.goBack();
          return;
        }
        const titulos = new Map(n.origen?.tipo === 'tema' ? loadContent().gramatica.temas.map((t) => [t.id, t.titulo]) : []);
        const leida = conTituloDeTema(n, titulos);
        setNota(leida);
        setInicial(soloBorrador(leida));
        setBorrador(soloBorrador(leida));
      },
      (e: unknown) => {
        void registrarFalla(e, 'notas:leer');
        if (vigente) nav.goBack();
      }
    );
    return () => {
      vigente = false;
    };
  }, [id, usuarioId, nav]);

  const conCambios = inicial !== null && !mismoBorrador(inicial, borrador);
  const puedeGuardar = inicial !== null && tieneContenido(borrador) && estado !== 'guardando' && estado !== 'guardada';

  usePreventRemove(conCambios && estado !== 'guardada', ({ data }) => {
    Alert.alert('¿Salir sin guardar?', 'Se pierde lo que escribiste en esta nota.', [
      { text: 'Seguir escribiendo', style: 'cancel' },
      { text: 'Salir sin guardar', style: 'destructive', onPress: () => nav.dispatch(data.action) },
    ]);
  });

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
    if (id !== undefined && !conCambios) {
      nav.goBack();
      return;
    }
    setEstado('guardando');
    try {
      const lista = id === undefined ? (await crearNota(usuarioId, borrador)) !== null : await editarNota(usuarioId, id, borrador);
      setEstado(lista ? 'guardada' : 'error');
    } catch (e) {
      void registrarFalla(e, 'notas:guardar');
      setEstado('error');
    }
  };

  return { nav, nota, lista: inicial !== null, borrador, estado, puedeGuardar, cambiar, alternarEtiqueta, guardar };
}
