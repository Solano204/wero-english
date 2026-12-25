import { useEffect } from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { precargar } from '@/services/media';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getPackEntries } from '@/data/repos/frases';
import { getCardStates, getDueCards } from '@/data/repos/tarjetas';
import { useCarga } from '@/shared/hooks/useCarga';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { loadContent } from '@/data/contenido';
import type { ContentFilter, Entry } from '@/types';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Las frases del pack y en qué va cada una. `vistas` cuenta lo mismo que `getPackCounts`. */
interface AvancePack {
  frases: Entry[];
  vistas: number;
  dominadas: ReadonlySet<number>;
  porRepasar: ReadonlySet<number>;
}

async function leerPack(usuarioId: number | undefined, packId: string, filtro: ContentFilter): Promise<AvancePack> {
  const frases = await getPackEntries(packId, filtro);
  if (usuarioId === undefined || frases.length === 0) {
    return { frases, vistas: 0, dominadas: new Set(), porRepasar: new Set() };
  }
  const [estados, vencidas] = await Promise.all([
    getCardStates(usuarioId, frases.map((e) => e.id)),
    getDueCards(usuarioId, { ...filtro, packs: [packId] }, frases.length),
  ]);
  return {
    frases,
    vistas: estados.size,
    dominadas: new Set([...estados.values()].filter((s) => s.dominada === 1).map((s) => s.entry_id)),
    porRepasar: new Set(vencidas.map((v) => v.entry.id)),
  };
}

type Rt = RouteProp<RootStackParams, 'PackDetail'>;

/**
 * El detalle de un pack: sus frases y su estado.
 */
export function useDetallePack() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const user = useAuthStore((s) => s.user);
  const filter = useSettingsStore((s) => s.filter);
  const content = loadContent();

  const carga = useCarga(() => leerPack(user?.id, params.packId, filter()), [user, params.packId, filter], {
    alEnfocar: true,
  });

  const pack = content.packs.packs.find((p) => p.id === params.packId);

  // Al entrar al pack se van bajando en segundo plano los medios que falten de sus frases.
  const frases = carga.datos?.frases;
  useEffect(() => {
    if (frases) precargar(frases.flatMap((e) => [e.audio_en, e.audio_es, e.imagen]));
  }, [frases]);

  const abrir = (e: Entry) => nav.navigate('Detail', { entryId: e.id });

  return { nav, params, carga, pack, abrir };
}
