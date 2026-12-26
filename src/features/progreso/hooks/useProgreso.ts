import { loadContent } from '@/data/contenido';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSharedValue } from 'react-native-reanimated';
import { useVisto } from '@/shared/hooks/useVisibilidad';
import { DIAS_POR_BLOQUE, ventana, type ProgresoMundo } from '@/features/progreso/logic/datos';
import { getGameRecords } from '@/data/repos/partidas';
import { resumenTodos } from '@/data/repos/niveles';
import { getDominadas, getProgresoPorMundo, getStats, type Dominadas } from '@/data/repos/estadisticas';
import type { Stats } from '@/types';
import { getRecentDays } from '@/data/repos/progreso';
import { habladoDesde } from '@/domain/resumenVoz';
import { leerHistorialVoz } from '@/services/historialVoz';
import type { Niveles } from '@/domain/resumenNiveles';
import type { JuegoRecord } from '@/types';
import { useCarga } from '@/shared/hooks/useCarga';
import { useEntradaPantalla } from '@/shared/hooks/useEntradaPantalla';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { addDays, dayKey, startOfDay } from '@/domain/fechas';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

interface Datos {
  stats: Stats | null;
  dominadas: Dominadas;
  dias: { dia: string; respuestas: number; aciertos: number }[];
  mundos: Record<string, ProgresoMundo>;
  niveles: Record<string, Niveles>;
  records: Record<string, JuegoRecord>;
  /** Lo hablado con Wero en los últimos siete días, los mismos de «Esta semana» en la gráfica. */
  hablado: { segundos: number; frases: number };
}

const SIN_DATOS: Datos = { stats: null, dominadas: { dominadas: 0, total: 0 }, dias: [], mundos: {}, niveles: {}, records: {}, hablado: { segundos: 0, frases: 0 } };

/**
 * Progreso: estadísticas, mundos, juegos y la gráfica de días.
 */
export function useProgreso() {
  const nav = useNavigation<Nav>();
  const user = useAuthStore((s) => s.user);
  const scrollY = useSharedValue(0);
  const { estiloFundido } = useEntradaPantalla('progreso');
  const filter = useSettingsStore((s) => s.filter);

  const carga = useCarga(
    async (): Promise<Datos> => {
      if (!user) return SIN_DATOS;
      const [stats, dominadas, dias, mundos, niveles, records, historialVoz] = await Promise.all([
        getStats(user.id),
        getDominadas(user.id, filter()),
        getRecentDays(user.id, 21),
        getProgresoPorMundo(user.id, filter()),
        resumenTodos(user.id),
        getGameRecords(user.id),
        leerHistorialVoz(user.id),
      ]);
      const hablado = habladoDesde(historialVoz, addDays(startOfDay(), 1 - DIAS_POR_BLOQUE));
      return { stats, dominadas, dias, mundos, niveles, records, hablado };
    },
    [user, filter],
    { alEnfocar: true }
  );

  const diasCargados = carga.datos?.dias;
  const registrados = (diasCargados ?? []);
  const dias = ventana(registrados, dayKey());
  // Sin días registrados, o ninguno dentro de las últimas tres semanas: nada de gráfica en ceros.
  const sinDias = registrados.length === 0 || dias.every((d) => d.respuestas === 0);
  const hoy = dias[dias.length - 1]?.respuestas ?? 0;
  const espectro = useVisto(scrollY);
  const seccionMundos = useVisto(scrollY);

  // Los mundos del catálogo se leen cuando la pantalla los pide (loadContent es perezoso por archivo).
  const mundosCatalogo = () => loadContent().packs.mundos;

  return { nav, user, scrollY, estiloFundido, carga, refrescar: carga.refrescar, dias, hoy, sinDias, espectro, seccionMundos, mundosCatalogo };
}
