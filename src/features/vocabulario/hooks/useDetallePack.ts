import { useEffect } from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { precargar } from '@/services/media';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getPackEntries } from '@/data/repos/frases';
import { useCarga } from '@/shared/hooks/useCarga';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { loadContent } from '@/data/contenido';
import type { Entry } from '@/types';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

type Rt = RouteProp<RootStackParams, 'PackDetail'>;

/**
 * El detalle de un pack: sus frases y su estado.
 */
export function useDetallePack() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const filter = useSettingsStore((s) => s.filter);
  const content = loadContent();

  const carga = useCarga(() => getPackEntries(params.packId, filter()), [params.packId, filter], {
    alEnfocar: true,
  });

  const pack = content.packs.packs.find((p) => p.id === params.packId);

  // Al entrar al pack se van bajando en segundo plano los medios que falten de sus frases.
  const frases = carga.datos;
  useEffect(() => {
    if (frases) precargar(frases.flatMap((e) => [e.audio_en, e.audio_es, e.imagen]));
  }, [frases]);

  const abrir = (e: Entry) => nav.navigate('Detail', { entryId: e.id });

  return { nav, params, carga, pack, abrir };
}
