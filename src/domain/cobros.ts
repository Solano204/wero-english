/** Comprar un plan en Google Play: qué se compra, qué cambio de plan es y qué se le dice a la persona. */

export interface PlanEnVenta {
  id: string;
  producto: string;
  nombre: string;
  minutosMes: number;
}

/** What Google Play has bought on this phone, as far as the app cares. */
export interface CompraDeTienda {
  producto: string;
  token: string;
  /** Paying in cash: Google has not received the money yet. */
  pendiente: boolean;
  /** Google already knows the plan was given. */
  confirmada: boolean;
}

export type ErrorCobro =
  | 'cancelada'
  | 'pendiente'
  | 'sin_compras'
  | 'otra_cuenta'
  | 'ya_tiene_plan'
  | 'vencida'
  | 'sesion'
  | 'red'
  | 'no_disponible';

/** What the Worker answers when it does not give the plan. */
export function errorDeCompra(status: number, cuerpo: unknown): ErrorCobro {
  const razon = (cuerpo as { error?: unknown } | null)?.error;
  if (razon === 'compra_de_otra_cuenta') return 'otra_cuenta';
  if (razon === 'compra_pendiente') return 'pendiente';
  if (razon === 'ya_tiene_plan') return 'ya_tiene_plan';
  if (razon === 'compra_sin_vigencia' || razon === 'compra_invalida') return 'vencida';
  if (status === 401) return 'sesion';
  return status >= 500 ? 'no_disponible' : 'red';
}

/** What Google Play answers when the purchase does not go through. */
export function errorDeTienda(codigo: unknown): ErrorCobro {
  if (codigo === 'user-cancelled') return 'cancelada';
  if (codigo === 'pending' || codigo === 'deferred-payment') return 'pendiente';
  if (codigo === 'network-error' || codigo === 'service-disconnected' || codigo === 'service-timeout') return 'red';
  return 'no_disponible';
}

/** Null: they closed Google's sheet themselves, there is nothing to say. */
export function avisoDeCobro(error: ErrorCobro): string | null {
  switch (error) {
    case 'cancelada':
      return null;
    case 'pendiente':
      return 'Tu pago está pendiente. En cuanto Google Play lo reciba, vuelve aquí y toca «Restaurar compras».';
    case 'sin_compras':
      return 'No encontramos un plan de Wero en la cuenta de Google Play de este teléfono.';
    case 'otra_cuenta':
      return 'Ese plan se compró con otra cuenta de Wero. Entra con esa cuenta para usarlo.';
    case 'ya_tiene_plan':
      return 'Ya tienes un plan igual o mejor. Google Play te regresa el dinero de esta compra en unos días.';
    case 'vencida':
      return 'Ese plan ya terminó o se reembolsó.';
    case 'sesion':
      return 'Vuelve a entrar con tu cuenta de Google para comprar un plan.';
    case 'red':
      return 'No se pudo conectar. Si ya pagaste, tu compra está a salvo: toca «Restaurar compras» cuando tengas internet.';
    case 'no_disponible':
      return 'Google Play no está disponible en este momento. Intenta en un rato.';
  }
}

export interface Cambio {
  producto: string;
  token: string;
  /** Going up is charged now; going down waits for the next payment, so what was already paid is not lost. */
  modo: 'charge-prorated-price' | 'deferred';
}

/** What it replaces, if there is another plan in force. */
export function cambioDePlan(nuevo: PlanEnVenta, compradas: readonly CompraDeTienda[], planes: readonly PlanEnVenta[]): Cambio | null {
  const actual = compradas.find((c) => !c.pendiente && c.producto !== nuevo.producto && planes.some((p) => p.producto === c.producto));
  if (!actual) return null;
  const minutosDe = planes.find((p) => p.producto === actual.producto)?.minutosMes ?? 0;
  return { producto: actual.producto, token: actual.token, modo: nuevo.minutosMes > minutosDe ? 'charge-prorated-price' : 'deferred' };
}
