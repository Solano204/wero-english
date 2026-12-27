import { VOZ } from '@/config/voz';
import { cambioDePlan, errorDeCompra, errorDeTienda, type ErrorCobro, type PlanEnVenta } from '@/domain/cobros';
import { esSaldo, sesionUtil, type SaldoServidor } from '@/domain/vozEnVivo';
import { credencialDe, piezasReales, type CuentaDeVoz } from '@/services/conversacionVoz';
import { leerSesionVoz } from '@/services/sesionVoz';
import { tiendaPlay, type Tienda } from '@/services/tiendaPlay';

/**
 * Comprar un plan: la hoja es de Google Play, y quien da el plan es el Worker, después de preguntarle a Google. El
 * teléfono nunca decide que algo está pagado. Una compra que se quedó a medias se manda después (`enviarPendientes`).
 */
export type ResultadoCobro = { ok: true; saldo: SaldoServidor } | { ok: false; error: ErrorCobro };

interface Respuesta {
  status: number;
  cuerpo: unknown;
}
export interface PiezasCobro {
  /** Who this is, for the Worker. It may ask Google; only when the person taps. */
  credencial: (cuenta: CuentaDeVoz) => Promise<string | null>;
  /** The same, without ever showing anything. */
  credencialCallada: (sub: string) => Promise<string | null>;
  pedir: (token: string, compra?: string) => Promise<Respuesta>;
  tienda: Tienda;
}

const piezasDeCobro: PiezasCobro = {
  credencial: async (cuenta) => {
    const c = await credencialDe(cuenta, piezasReales);
    return c.ok ? c.token : null;
  },
  credencialCallada: async (sub) => {
    const s = await leerSesionVoz(sub).catch(() => null);
    return sesionUtil(s, Date.now()) ? s.token : null;
  },
  pedir: async (token, compra) => {
    const r = await fetch(`${VOZ.workerUrl}/voz/compra`, {
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      ...(compra ? { method: 'POST', body: JSON.stringify({ token: compra }) } : {}),
    });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  },
  tienda: tiendaPlay,
};

const no = (error: ErrorCobro): ResultadoCobro => ({ ok: false, error });
const codigoDe = (e: unknown): unknown => (e as { code?: unknown } | null)?.code;
const esDeWero = (producto: string): boolean => VOZ.planes.some((p) => p.producto === producto);

/** Hands the Worker every Wero plan bought on this phone; the first one that counts is the plan. */
async function enviar(token: string, p: PiezasCobro, soloNuevas = false): Promise<ResultadoCobro> {
  const compradas = (await p.tienda.compradas()).filter((c) => esDeWero(c.producto) && !(soloNuevas && c.confirmada));
  let error: ErrorCobro = 'sin_compras';
  for (const c of compradas) {
    if (c.pendiente) {
      error = 'pendiente';
      continue;
    }
    const r = await p.pedir(token, c.token);
    if (r.status === 200 && esSaldo(r.cuerpo)) return { ok: true, saldo: r.cuerpo };
    error = errorDeCompra(r.status, r.cuerpo);
  }
  return no(error);
}

export async function comprarPlan(cuenta: CuentaDeVoz | null, plan: PlanEnVenta, p: PiezasCobro = piezasDeCobro): Promise<ResultadoCobro> {
  if (!cuenta) return no('sesion');
  let token: string | null;
  let quien: Respuesta;
  try {
    token = await p.credencial(cuenta);
    if (!token) return no('sesion');
    // Before charging anyone: the Worker has to be able to check the purchase, and says whose it will be.
    quien = await p.pedir(token);
  } catch {
    return no('red');
  }
  const id = (quien.cuerpo as { cuenta?: unknown } | null)?.cuenta;
  if (quien.status !== 200 || typeof id !== 'string') return no(errorDeCompra(quien.status, quien.cuerpo));
  try {
    const [precio] = await p.tienda.precios([plan.producto]);
    if (!precio) return no('no_disponible');
    await p.tienda.comprar({ producto: plan.producto, oferta: precio.oferta, cuenta: id, cambio: cambioDePlan(plan, await p.tienda.compradas(), VOZ.planes) });
  } catch (e) {
    // Already bought before (another phone, or it was left halfway): it only needs to be sent.
    if (codigoDe(e) !== 'already-owned') return no(errorDeTienda(codigoDe(e)));
  }
  return enviar(token, p).catch(() => no('red'));
}

export async function restaurarCompras(cuenta: CuentaDeVoz | null, p: PiezasCobro = piezasDeCobro): Promise<ResultadoCobro> {
  if (!cuenta) return no('sesion');
  try {
    const token = await p.credencial(cuenta);
    return token ? await enviar(token, p) : no('sesion');
  } catch (e) {
    return no(codigoDe(e) === undefined ? 'red' : errorDeTienda(codigoDe(e)));
  }
}

/** Paid, but the app closed or the network dropped before the Worker knew: sent quietly, or Google would return the money. */
export async function enviarPendientes(sub: string, p: PiezasCobro = piezasDeCobro): Promise<SaldoServidor | null> {
  try {
    const token = await p.credencialCallada(sub);
    const r = token ? await enviar(token, p, true) : null;
    return r?.ok ? r.saldo : null;
  } catch {
    return null;
  }
}

/** Google Play's own prices, by product. Empty if they cannot be known: the screen shows the ones in the config. */
export async function preciosDePlanes(p: PiezasCobro = piezasDeCobro): Promise<Record<string, string>> {
  try {
    return Object.fromEntries((await p.tienda.precios(VOZ.planes.map((x) => x.producto))).map((x) => [x.producto, x.precio]));
  } catch {
    return {};
  }
}
