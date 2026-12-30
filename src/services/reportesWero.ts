import { VOZ } from '@/config/voz';
import { enEspera, esperaValida, tieneDestino, type ReporteEnEspera, type ReporteWero } from '@/domain/reporteWero';
import { sesionUtil } from '@/domain/vozEnVivo';
import { borrarVoz, guardarVoz, leerVoz } from './guardadoVoz';
import { leerSesionVoz } from './sesionVoz';

/**
 * Reports of something Wero said. Each one is written on the phone first and leaves from there, so it is never lost
 * without internet. They wait out of the Android backup (guardadoVoz.ts), and «Borrar mis datos» and deleting the
 * account take them away (services/cuenta/borrado.ts).
 */
const nombre = (usuarioId: number): string => `reportes-${usuarioId}`;
const ESPERA_MS = 15_000;

type Enviar = (token: string, reporte: ReporteWero) => Promise<number>;

const enviarDeVerdad: Enviar = async (token, reporte) => {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ESPERA_MS);
  try {
    const r = await fetch(`${VOZ.workerUrl}/voz/reporte`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(reporte),
      signal: corte.signal,
    });
    return r.status;
  } finally {
    clearTimeout(reloj);
  }
};

async function leer(usuarioId: number): Promise<ReporteEnEspera[]> {
  try {
    return esperaValida(await leerVoz(nombre(usuarioId)));
  } catch {
    return [];
  }
}

/** One change to the file at a time: a report sent while another is being written must not undo it. */
let turno: Promise<unknown> = Promise.resolve();
function enTurno<T>(fn: () => Promise<T>): Promise<T> {
  const mio = turno.then(fn, fn);
  turno = mio.catch(() => undefined);
  return mio;
}

export function guardarReporte(usuarioId: number, reporte: ReporteWero): Promise<void> {
  return enTurno(async () => {
    const id = `${Date.now()}-${Math.random()}`;
    guardarVoz(nombre(usuarioId), enEspera(await leer(usuarioId), { id, reporte }));
  });
}

async function mandar(usuarioId: number, sub: string, enviar: Enviar): Promise<void> {
  const sesion = await leerSesionVoz(sub);
  // Without a session nothing is asked: Google's account chooser must not show up for this. The next talk renews it.
  if (VOZ.workerUrl === '' || !sesionUtil(sesion, Date.now())) return;
  for (;;) {
    const [siguiente] = await leer(usuarioId);
    if (!siguiente || !tieneDestino(await enviar(sesion.token, siguiente.reporte))) return;
    await enTurno(async () => {
      const lista = await leer(usuarioId);
      if (lista.some((e) => e.id === siguiente.id)) guardarVoz(nombre(usuarioId), lista.filter((e) => e.id !== siguiente.id));
    });
  }
}

/** One round at a time, so that no report is sent twice. */
let enCurso: Promise<void> | null = null;

/** Sends what is waiting. Never throws: whatever could not leave stays for the next time. */
export function enviarReportes(usuarioId: number, sub: string, enviar: Enviar = enviarDeVerdad): Promise<void> {
  enCurso ??= mandar(usuarioId, sub, enviar)
    .catch(() => undefined)
    .finally(() => {
      enCurso = null;
    });
  return enCurso;
}

export function borrarReportes(usuarioId: number): Promise<void> {
  return enTurno(() => borrarVoz(nombre(usuarioId)));
}
