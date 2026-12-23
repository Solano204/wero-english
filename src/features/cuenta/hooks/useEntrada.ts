import { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParams } from '@/types/rutas';
import * as consentimiento from '@/services/cuenta/consentimiento';
import { useAuthStore } from '@/estado/useAuthStore';
import { conFinalAsync } from '@/shared/utils/conFinal';
import { useShallow } from 'zustand/react/shallow';

type Accion = 'google' | 'vincular' | 'nueva' | null;

/**
 * La entrada: Google y vincular el avance.
 */
export function useEntrada() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const [accion, setAccion] = useState<Accion>(null);

  const {
    entrarConGoogle,
    resolverVinculo,
    cancelarVinculo,
    vinculoPendiente,
    aviso: avisoEntrada,
    limpiarAviso,
    busy,
    error,
    clearError,
  } = useAuthStore(
    useShallow((st) => ({
      entrarConGoogle: st.entrarConGoogle,
      resolverVinculo: st.resolverVinculo,
      cancelarVinculo: st.cancelarVinculo,
      vinculoPendiente: st.vinculoPendiente,
      aviso: st.aviso,
      limpiarAviso: st.limpiarAviso,
      busy: st.busy,
      error: st.error,
      clearError: st.clearError,
    }))
  );

  useEffect(() => {
    clearError();
  }, [clearError]);

  // Cada botón muestra su propia carga: el resto solo se bloquea.
  const correr = async (quien: Accion, fn: () => Promise<unknown>) => {
    limpiarAviso();
    setAccion(quien);
    await conFinalAsync(async () => {
      await fn();
    }, () => {
      setAccion(null);
    });
  };

  // Tocar «Continuar con Google» bajo «Al continuar aceptas…» es el consentimiento: se guarda antes
  // de abrir la hoja de cuentas porque restore() lo exige para la entrada automática al reabrir la app.
  const conGoogle = () =>
    correr('google', async () => {
      await consentimiento.guardar('google', true);
      await entrarConGoogle();
    });

  return { nav, accion, resolverVinculo, cancelarVinculo, vinculoPendiente, avisoEntrada, busy, error, correr, conGoogle };
}
