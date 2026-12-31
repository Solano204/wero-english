import { useCallback, useState } from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { todosLosClips } from '@/data/clips';
import { loadContent } from '@/data/contenido';
import { getEntry, searchEntries } from '@/data/repos/frases';
import { borrarNota, fijarNota, getNota } from '@/data/repos/misNotas';
import { isFavorite, toggleFavorite } from '@/data/repos/tarjetas';
import { clipsVisibles } from '@/domain/clips';
import { conTituloDeTema } from '@/domain/notas';
import { normalizeAnswer } from '@/domain/texto';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { registrarFalla } from '@/services/fallas';
import { useCarga } from '@/shared/hooks/useCarga';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';
import type { Entry } from '@/types';
import type { Nota, OrigenNota } from '@/types/notas';
import type { RootStackParams } from '@/types/rutas';

interface Detalle {
  nota: Nota;
  /** La misma frase en el catálogo, si está: es la que tiene audio y puede ir a Mi mazo. */
  entry: Entry | null;
  enMazo: boolean;
  /** El audio de lo que se guardó. Un clip no tiene: se oye en su video. */
  audio: string | null;
  /** Lo de donde salió se puede abrir todavía (existe y el Modo Limpio no lo esconde). */
  abrible: boolean;
}

const RETIRADA = 'Esta frase ya no está en Wero.';
const PUNTO_FINAL = /[.?!…]+$/;

/** La frase del catálogo de una nota: por su id o, si salió de un clip o de una conversación, la que diga exactamente lo mismo. */
async function fraseDelCatalogo(origen: OrigenNota | null): Promise<Entry | null> {
  if (!origen || origen.tipo === 'tema') return null;
  if (origen.tipo === 'frase' && origen.id !== null) return getEntry(Number(origen.id));
  const buscada = normalizeAnswer(origen.en);
  const candidatas = await searchEntries(origen.en.trim().replace(PUNTO_FINAL, ''), useSettingsStore.getState().filter());
  return candidatas.find((e) => normalizeAnswer(e.phrase) === buscada) ?? null;
}

async function leerDetalle(usuarioId: number, id: number): Promise<Detalle | null> {
  const leida = await getNota(usuarioId, id);
  if (!leida) return null;
  const { origen } = leida;
  const entry = await fraseDelCatalogo(origen);
  const enMazo = entry ? await isFavorite(usuarioId, entry.id) : false;
  const base = { nota: leida, entry, enMazo, audio: null };

  switch (origen?.tipo) {
    case 'tema': {
      const temas = loadContent().gramatica.temas;
      return { ...base, nota: conTituloDeTema(leida, new Map(temas.map((t) => [t.id, t.titulo]))), abrible: temas.some((t) => t.id === origen.id) };
    }
    case 'error': {
      const error = loadContent().errores.errores.find((e) => e.id === origen.id);
      return { ...base, audio: error?.audio ?? null, abrible: error !== undefined };
    }
    case 'clip': {
      const visibles = clipsVisibles(todosLosClips(), useSettingsStore.getState().modoLimpio);
      return { ...base, abrible: visibles.some((c) => c.id === origen.id) };
    }
    case 'frase':
      // La nota guardó su propia copia del texto: si la frase se retiró, tampoco se enseña.
      if (origen.id !== null && !entry) return { ...base, nota: { ...leida, origen: { ...origen, en: RETIRADA, es: '' } }, abrible: false };
      return { ...base, audio: entry?.audio_en ?? null, abrible: entry !== null };
    default:
      return { ...base, audio: entry?.audio_en ?? null, abrible: entry !== null };
  }
}

/** El detalle de una nota: de dónde sale, fijarla, borrarla y mandar su frase a Mi mazo. */
export function useNota() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { id } = useRoute<RouteProp<RootStackParams, 'Nota'>>().params;
  useCortarAudioAlSalir();
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const carga = useCarga(async () => (usuarioId === null ? null : leerDetalle(usuarioId, id)), [usuarioId, id], {
    alEnfocar: true,
    esVacio: (d) => d === null,
  });
  const datos = carga.datos;
  const [aviso, setAviso] = useState<'borrar' | 'fallo' | null>(null);
  const cerrarAviso = useCallback(() => setAviso(null), []);
  const preguntarBorrar = () => setAviso('borrar');

  const hacer = (accion: (usuario: number) => Promise<unknown>, despues: () => unknown) => {
    if (usuarioId === null) return;
    accion(usuarioId).then(despues, (e: unknown) => {
      void registrarFalla(e, 'notas:detalle');
      setAviso('fallo');
    });
  };

  const alternarFijada = () => {
    if (datos) hacer((u) => fijarNota(u, id, !datos.nota.fijada), carga.refrescar);
  };
  const alternarMazo = () => {
    const entry = datos?.entry;
    if (entry) hacer((u) => toggleFavorite(u, entry.id), carga.refrescar);
  };
  const borrar = () => {
    setAviso(null);
    hacer((u) => borrarNota(u, id), () => nav.goBack());
  };

  const abrirOrigen = () => {
    const origen = datos?.nota.origen;
    if (!origen) return;
    if (origen.tipo === 'frase') {
      if (datos.entry) nav.navigate('Detail', { entryId: datos.entry.id });
      return;
    }
    if (origen.id === null) return;
    if (origen.tipo === 'clip') nav.navigate('Clips', { abrir: { clipId: origen.id, linea: origen.linea ?? 1 } });
    else if (origen.tipo === 'error') nav.navigate('ErrorDetail', { errorId: origen.id });
    else nav.navigate('GramaticaTema', { temaId: origen.id });
  };

  return { nav, id, carga, datos, alternarFijada, alternarMazo, borrar, abrirOrigen, aviso, cerrarAviso, preguntarBorrar };
}
