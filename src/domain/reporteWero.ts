import type { ModoVoz } from './minutosVoz';

/** What can be wrong with something Wero said. The ids are the Worker's (wero-voz-worker/src/reportes.ts). */
export const MOTIVOS_REPORTE = [
  { id: 'ofensivo', label: 'Ofensivo o inapropiado' },
  { id: 'falso', label: 'Información falsa o peligrosa' },
  { id: 'correccion', label: 'Corrección equivocada' },
  { id: 'otro', label: 'Otro' },
] as const;
export type MotivoReporte = (typeof MOTIVOS_REPORTE)[number]['id'];

/** The same limit as the Worker's. */
export const COMENTARIO_MAX = 300;
/** How many can wait for the internet to come back. The oldest go first. */
export const MAX_REPORTES_EN_ESPERA = 50;

/** Everything that leaves the phone. What the person said and who they are have no place here. */
export interface ReporteWero {
  respuesta: string;
  motivo: MotivoReporte;
  comentario: string;
  modo: ModoVoz;
}
/** `id` only tells them apart on this phone: it is not sent. */
export interface ReporteEnEspera {
  id: string;
  reporte: ReporteWero;
}

export const enEspera = (lista: readonly ReporteEnEspera[], nuevo: ReporteEnEspera): ReporteEnEspera[] => [...lista, nuevo].slice(-MAX_REPORTES_EN_ESPERA);

/** What was read back from the phone, trusting nothing. */
export function esperaValida(crudo: unknown): ReporteEnEspera[] {
  if (!Array.isArray(crudo)) return [];
  return crudo.filter((e): e is ReporteEnEspera => {
    const r = (e as Partial<ReporteEnEspera> | null)?.reporte;
    return typeof e?.id === 'string' && typeof r?.respuesta === 'string' && typeof r.comentario === 'string' && typeof r.modo === 'string' && MOTIVOS_REPORTE.some((m) => m.id === r.motivo);
  });
}

/**
 * What to do after the Worker answers. 200: it has it. 400: it will never take it, so it does not wait forever.
 * Anything else (today's limit, an expired session, a failure) waits for another try.
 */
export const tieneDestino = (status: number): boolean => status === 200 || status === 400;
