import { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getFallosMigracion } from '@/data/cliente';
import { leerMinutos } from '@/data/repos/minutosVoz';
import { leerPendientes, type Pendientes } from '@/data/repos/seguir';
import { getNuevasHoy } from '@/data/repos/progreso';
import { getResumenPracticar } from '@/data/repos/resumenPracticar';
import { composicionSesion, filtroEstudio } from '@/domain/cola';
import { textoMinutos } from '@/domain/conversacionVoz';
import { dayKey } from '@/domain/fechas';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { listoParaDiferidos, trasArranque } from '@/services/trasArranque';
import { useCarga } from '@/shared/hooks/useCarga';
import { marcar, marcarInteractivo } from '@/shared/utils/marcasArranque';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

export interface DatosInicio {
  racha: number;
  /** Frases contestadas hoy, contra la meta del día. */
  hechas: number;
  meta: number;
  repasos: number;
  nuevas: number;
  /** Frases nuevas que quedan en el catálogo, ya sin el límite de hoy. */
  nuevasCatalogo: number;
  minutos: string;
}

/** Lo que pinta Inicio, la primera pantalla: racha, minutos con Wero y la rutina de hoy. */
export function useInicio() {
  const nav = useNavigation<Nav>();
  const user = useAuthStore((s) => s.user);
  const filter = useSettingsStore((s) => s.filter);
  const meta = useSettingsStore((s) => s.metaDiaria);
  const nuevasPorDia = useSettingsStore((s) => s.nuevasPorDia);
  const modoLimpio = useSettingsStore((s) => s.modoLimpio);

  const carga = useCarga(
    async (): Promise<DatosInicio | null> => {
      if (!user) return null;
      const [r, yaHoy, saldo] = await Promise.all([
        getResumenPracticar(user.id, filtroEstudio(filter())),
        getNuevasHoy(user.id),
        leerMinutos(user.id),
      ]);
      const sesion = composicionSesion({ size: meta, nuevasPorDia, yaHoy, vencidas: r.vencidas, nuevas: r.nuevas });
      const hoy = r.dias[0];
      return {
        racha: r.stats?.racha ?? 0,
        hechas: hoy?.dia === dayKey() ? hoy.respuestas : 0,
        meta,
        ...sesion,
        nuevasCatalogo: r.nuevas,
        minutos: textoMinutos(saldo),
      };
    },
    [user, filter, meta, nuevasPorDia],
    { alEnfocar: true }
  );

  // Lo empezado va aparte y después de la rutina: nada de esto retrasa el primer cuadro con datos.
  const pendientes = useCarga(
    async (): Promise<Pendientes | null> => {
      if (!user) return null;
      await new Promise<void>((resolve) => trasArranque(resolve));
      return leerPendientes(user.id, modoLimpio);
    },
    [user, modoLimpio],
    { alEnfocar: true }
  );

  // Medición del arranque: el primer cuadro, con o sin datos.
  useEffect(() => marcar('primerRender'), []);
  // El primer cuadro con los datos pintados: desde ahí corre lo que se dejó para después (trasArranque).
  const listo = carga.estado !== 'cargando';
  useEffect(() => {
    if (!listo) return undefined;
    const id = requestAnimationFrame(() => {
      marcarInteractivo();
      listoParaDiferidos();
    });
    return () => cancelAnimationFrame(id);
  }, [listo]);

  const nombre = user?.nombre?.trim().split(/\s+/)[0];
  return { nav, carga, pendientes: pendientes.datos, nombre, falloMigracion: getFallosMigracion()[0] };
}
