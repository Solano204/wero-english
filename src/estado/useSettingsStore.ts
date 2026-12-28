import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSetting,
  saveSettingsBatch,
  type Settings,
} from '@/data/repos/ajustes';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import type { ContentFilter } from '@/types';

interface SettingsState extends Settings {
  loaded: boolean;
  load: (usuarioId: number) => Promise<void>;
  set: <K extends keyof Settings>(
    usuarioId: number,
    key: K,
    value: Settings[K]
  ) => Promise<void>;
  /** Varios ajustes de una vez, guardados en una sola transacción. */
  setVarios: (usuarioId: number, parcial: Partial<Settings>) => Promise<void>;
  /**
   * El filtro que consumen todas las consultas de contenido. Es una función nueva cada vez que cambia uno de
   * CLAVES_FILTRO (y solo entonces): las cargas que dependen de `filter` se rehacen al cambiarlos.
   */
  filter: () => ContentFilter;
}

type AjustesFiltro = Pick<Settings, 'modoLimpio' | 'niveles' | 'especializados' | 'packsEstudiados'>;
const CLAVES_FILTRO: readonly (keyof Settings)[] = ['modoLimpio', 'niveles', 'especializados', 'packsEstudiados'];

/** Un filtro con los valores de ahora: una función nueva por cada cambio de esos ajustes. */
function filtroDe({ modoLimpio, niveles, especializados, packsEstudiados }: AjustesFiltro): () => ContentFilter {
  return () => ({ modoLimpio, niveles, especializados, packsEstudiados });
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  loaded: false,

  load: async (usuarioId) => {
    const s = await loadSettings(usuarioId);
    haptics.setHapticsEnabled(s.haptics);
    audio.setSfxEnabled(s.sonidosFeedback);
    set({ ...s, loaded: true, filter: filtroDe(s) });
  },

  set: async (usuarioId, key, value) => {
    set({ [key]: value } as Partial<SettingsState>);
    if (CLAVES_FILTRO.includes(key)) set({ filter: filtroDe(get()) });
    if (key === 'haptics') haptics.setHapticsEnabled(Boolean(value));
    if (key === 'sonidosFeedback') audio.setSfxEnabled(Boolean(value));
    await saveSetting(usuarioId, key, value);
  },

  setVarios: async (usuarioId, parcial) => {
    set(parcial as Partial<SettingsState>);
    if (CLAVES_FILTRO.some((k) => k in parcial)) set({ filter: filtroDe(get()) });
    await saveSettingsBatch(usuarioId, parcial);
  },

  filter: filtroDe(DEFAULT_SETTINGS),
}));
