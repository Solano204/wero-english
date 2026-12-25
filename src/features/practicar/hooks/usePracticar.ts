import { useNavigation } from '@react-navigation/native';
import { useSharedValue } from 'react-native-reanimated';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getResumenPracticar } from '@/data/repos/resumenPracticar';
import { filtroEstudio } from '@/domain/cola';
import { useCarga } from '@/shared/hooks/useCarga';
import { useEntradaPantalla } from '@/shared/hooks/useEntradaPantalla';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { PHRASAL_VERBOS } from '@/data/resumenContenido';
import type { RootStackParams } from '@/types/rutas';
import type { FuentesMeta } from '@/features/practicar/logic/metadatos';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Practicar: el dato de cada modo, la racha, los repasos apagados y el reto de la semana. */
export function usePracticar() {
  const nav = useNavigation<Nav>();
  const scrollY = useSharedValue(0);
  const { estiloFundido } = useEntradaPantalla('practicar');
  const user = useAuthStore((s) => s.user);
  const filter = useSettingsStore((s) => s.filter);

  const carga = useCarga(
    () => (user ? getResumenPracticar(user.id, filtroEstudio(filter())) : Promise.resolve(null)),
    [user, filter],
    { alEnfocar: true }
  );
  const { datos } = carga;

  const fuentesMeta: FuentesMeta | null = datos
    ? {
        niveles: datos.niveles,
        records: datos.records,
        paresLimpios: datos.habla.dominados,
        atoradas: datos.stats?.atoradas ?? 0,
        guardadas: datos.stats?.favoritas ?? 0,
        frasesPhrasal: PHRASAL_VERBOS,
      }
    : null;

  return {
    nav,
    scrollY,
    estiloFundido,
    usuarioId: user?.id ?? null,
    carga,
    fuentesMeta,
    racha: datos?.stats?.racha ?? 0,
    apagadas: datos?.apagadas ?? [],
    reto: datos?.reto ?? null,
  };
}
