import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { COBROS_ACTIVOS } from '@/config/monetizacion';
import { VOZ } from '@/config/voz';
import { guardarMinutos } from '@/data/repos/minutosVoz';
import { avisoDeCobro, type PlanEnVenta } from '@/domain/cobros';
import { conSaldoServidor, saldoInicial } from '@/domain/minutosVoz';
import type { SaldoServidor } from '@/domain/vozEnVivo';
import { useAuthStore } from '@/estado/useAuthStore';
import { quitarAnuncios } from '@/services/anuncios';
import { comprarPlan, preciosDePlanes, restaurarCompras, type ResultadoCobro } from '@/services/cobros';
import { saldoServidor } from '@/services/conversacionVoz';
import { sinEsperar } from '@/services/fallas';
import { useSinConexion } from '@/shared/hooks/useSinConexion';

const URL_SUSCRIPCIONES = 'https://play.google.com/store/account/subscriptions?package=app.wero.mobile';

/** Comprar, restaurar y administrar el plan. Con COBROS_ACTIVOS apagado no pide nada a nadie. */
export function useCobros() {
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const sub = useAuthStore((s) => s.user?.google_sub ?? null);
  const correo = useAuthStore((s) => s.user?.email ?? null);
  const [precios, setPrecios] = useState<Record<string, string>>({});
  const [miPlan, setMiPlan] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const vivo = useRef(true);
  // Al volver la red se piden otra vez los precios y el plan.
  const sinRed = useSinConexion();
  /** Two quick taps would open Google's sheet twice. */
  const enCurso = useRef(false);

  const tomarSaldo = useCallback(
    (s: SaldoServidor) => {
      if (usuarioId !== null) sinEsperar(guardarMinutos(usuarioId, conSaldoServidor(saldoInicial(VOZ), s)), 'planes:saldo');
      if (s.plan === 'suscrito') quitarAnuncios();
      if (vivo.current) setMiPlan(s.plan === 'suscrito' ? (s.nivel ?? null) : null);
    },
    [usuarioId]
  );

  useEffect(() => {
    vivo.current = true;
    if (COBROS_ACTIVOS) {
      void preciosDePlanes().then((p) => vivo.current && setPrecios((antes) => ({ ...antes, ...p })));
      void saldoServidor(undefined, sub).then((s) => s && tomarSaldo(s));
    }
    return () => {
      vivo.current = false;
    };
  }, [sub, tomarSaldo, sinRed]);

  const hacer = useCallback(
    async (accion: () => Promise<ResultadoCobro>, listo: string) => {
      if (enCurso.current) return;
      enCurso.current = true;
      setOcupado(true);
      setAviso(null);
      const r = await accion();
      enCurso.current = false;
      if (r.ok) tomarSaldo(r.saldo);
      if (!vivo.current) return;
      setAviso(r.ok ? listo : avisoDeCobro(r.error));
      setOcupado(false);
    },
    [tomarSaldo]
  );

  const cuenta = sub ? { sub, correo } : null;
  return {
    precios,
    miPlan,
    ocupado,
    aviso,
    comprar: (plan: PlanEnVenta) => hacer(() => comprarPlan(cuenta, plan), 'Listo. Tu plan está al día.'),
    restaurar: () => hacer(() => restaurarCompras(cuenta), 'Listo. Recuperamos tu plan.'),
    administrar: () => sinEsperar(Linking.openURL(URL_SUSCRIPCIONES), 'planes:administrar'),
  };
}
