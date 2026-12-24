import { VOZ } from '@/config/voz';
import {
  errorDeApertura,
  errorDeSaldo,
  esSaldo,
  leerMensaje,
  mensajeAudio,
  urlDelSocket,
  type ErrorConexion,
  type MotivoFin,
  type SaldoServidor,
} from '@/domain/vozEnVivo';
import { permisoMicrofono } from '@/services/audio/nativo';
import * as googleAuth from '@modules/wero-google-auth';
import * as audioVoz from '@modules/wero-voz-audio';

export type { ErrorConexion, MotivoFin, SaldoServidor };
export type ResultadoConexion =
  | { ok: true; cerrar: () => void; saldo: SaldoServidor }
  | { ok: false; error: ErrorConexion };

export interface SocketVoz {
  send: (texto: string) => void;
  close: () => void;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onerror: ((ev: { message?: unknown }) => void) | null;
  onclose: (() => void) | null;
}

/** Everything the session touches outside itself. The check swaps these for fakes; the app uses `piezasReales`. */
export interface PiezasVoz {
  /**
   * A fresh Google idToken (they expire within the hour) and whose it is, or null when nobody is signed in. On a phone
   * with several Google accounts this shows Google's account chooser, so it is only asked when the person taps to talk.
   */
  token: () => Promise<{ idToken: string; sub: string } | null>;
  permiso: () => Promise<boolean>;
  pedir: (url: string, cabeceras: Record<string, string>) => Promise<{ status: number; cuerpo: unknown }>;
  abrirSocket: (url: string, cabeceras: Record<string, string>) => SocketVoz;
  audio: {
    disponible: boolean;
    iniciar: (tasaMicrofono: number, tasaVoz: number) => Promise<void>;
    reproducir: (base64: string) => void;
    vaciar: () => void;
    detener: () => void;
    alAudio: (oyente: (base64: string) => void) => () => void;
  };
  /** Runs `fn` after `ms`; returns how to cancel it. */
  esperar: (ms: number, fn: () => void) => () => void;
}

type ConCabeceras = new (url: string, protocolos: string[] | undefined, opciones: { headers: Record<string, string> }) => WebSocket;

export const piezasReales: PiezasVoz = {
  token: async () => {
    const perfil = await googleAuth.iniciarSesionAutomatica();
    return perfil ? { idToken: perfil.idToken, sub: perfil.sub } : null;
  },
  permiso: permisoMicrofono,
  pedir: async (url, cabeceras) => {
    const r = await fetch(url, { headers: cabeceras });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  },
  abrirSocket: (url, cabeceras) => {
    // React Native's WebSocket takes the headers as a third argument; the web typing does not know it.
    const socket = new (WebSocket as unknown as ConCabeceras)(url, undefined, { headers: cabeceras });
    socket.binaryType = 'arraybuffer';
    return socket as unknown as SocketVoz;
  },
  audio: audioVoz,
  esperar: (ms, fn) => {
    const reloj = setTimeout(fn, ms);
    return () => clearTimeout(reloj);
  },
};

/** There is a Worker to call. Without it the screen says the voice is not available yet. */
export const servicioConfigurado = (): boolean => VOZ.workerUrl !== '';

const cabecerasDe = (token: string): Record<string, string> => ({ Authorization: `Bearer ${token}` });

/** The token of the last conversation opened in this run of the app. Asking Google for a new one can show a chooser. */
let ultimoToken: string | null = null;

/**
 * What the Worker says is left, asked with the token of the conversation just held. It never asks Google for a token:
 * before any conversation, or when it cannot be known (no network, token expired), the answer is null. Never throws.
 */
export async function saldoServidor(piezas: PiezasVoz = piezasReales): Promise<SaldoServidor | null> {
  if (!servicioConfigurado() || !ultimoToken) return null;
  try {
    const r = await piezas.pedir(`${VOZ.workerUrl}/voz/saldo`, cabecerasDe(ultimoToken));
    return r.status === 200 && esSaldo(r.cuerpo) ? r.cuerpo : null;
  } catch {
    return null;
  }
}

/**
 * Opens the conversation: checks the session and the minutes before touching the microphone, waits for the model to be
 * ready, and only then lets audio flow both ways. `alTerminar` fires when the conversation ends on its own (the Worker
 * cut it or the connection dropped); it never fires after `cerrar()`. `subDeLaCuenta` is the Google account the person is
 * signed in with: the minutes are charged to the account of the token, so a token of another account is refused.
 */
export async function abrirConversacion(
  subDeLaCuenta: string | null,
  alTerminar: (motivo: MotivoFin) => void = () => undefined,
  piezas: PiezasVoz = piezasReales
): Promise<ResultadoConexion> {
  if (!servicioConfigurado() || !piezas.audio.disponible) return { ok: false, error: 'no_disponible' };
  if (!subDeLaCuenta) return { ok: false, error: 'sesion' };

  let token: string;
  let saldo: { status: number; cuerpo: unknown };
  try {
    const credencial = await piezas.token();
    if (!credencial) return { ok: false, error: 'sesion' };
    if (credencial.sub !== subDeLaCuenta) return { ok: false, error: 'otra_cuenta' };
    token = credencial.idToken;
    ultimoToken = token;
    saldo = await piezas.pedir(`${VOZ.workerUrl}/voz/saldo`, cabecerasDe(token));
  } catch {
    return { ok: false, error: 'red' };
  }
  const errorSaldo = errorDeSaldo(saldo.status, saldo.cuerpo);
  if (errorSaldo || !esSaldo(saldo.cuerpo)) return { ok: false, error: errorSaldo ?? 'red' };
  const saldoInicial = saldo.cuerpo;
  if (!(await piezas.permiso())) return { ok: false, error: 'microfono' };

  return new Promise<ResultadoConexion>((resolver) => {
    let fase: 'abriendo' | 'hablando' | 'terminada' = 'abriendo';
    let soltarMicrofono: (() => void) | null = null;
    let socket: SocketVoz;

    const apagar = (): void => {
      fase = 'terminada';
      cancelarEspera();
      soltarMicrofono?.();
      soltarMicrofono = null;
      piezas.audio.detener();
      try {
        socket.close();
      } catch {
        // Already closed.
      }
    };
    /** Ends it from the outside (Worker or network): tells whoever is waiting, exactly once. */
    const terminar = (motivo: MotivoFin, error: ErrorConexion): void => {
      if (fase === 'terminada') return;
      const estaba = fase;
      apagar();
      if (estaba === 'abriendo') resolver({ ok: false, error });
      else alTerminar(motivo);
    };
    const cancelarEspera = piezas.esperar(VOZ.esperaConexionSeg * 1000, () => terminar('red', 'red'));

    const empezar = async (): Promise<void> => {
      try {
        await piezas.audio.iniciar(VOZ.tasaMicrofonoHz, VOZ.tasaVozHz);
      } catch {
        terminar('error', 'microfono');
        return;
      }
      // It may have been cut while the microphone was opening.
      if (fase !== 'abriendo') {
        piezas.audio.detener();
        return;
      }
      cancelarEspera();
      fase = 'hablando';
      soltarMicrofono = piezas.audio.alAudio((base64) => {
        if (fase === 'hablando') socket.send(mensajeAudio(base64, VOZ.tasaMicrofonoHz));
      });
      resolver({ ok: true, saldo: saldoInicial, cerrar: () => fase !== 'terminada' && apagar() });
    };

    try {
      socket = piezas.abrirSocket(urlDelSocket(VOZ.workerUrl), cabecerasDe(token));
    } catch {
      fase = 'terminada';
      cancelarEspera();
      resolver({ ok: false, error: 'red' });
      return;
    }
    let pidioEmpezar = false;
    socket.onmessage = (ev) => {
      for (const e of leerMensaje(ev.data)) {
        if (fase === 'terminada') return;
        if (e.tipo === 'fin') {
          terminar(e.motivo, e.motivo === 'sin_minutos' || e.motivo === 'tope_global' ? e.motivo : 'red');
        } else if (e.tipo === 'lista') {
          if (!pidioEmpezar) {
            pidioEmpezar = true;
            void empezar();
          }
        } else if (fase === 'hablando') {
          if (e.tipo === 'interrumpido') piezas.audio.vaciar();
          else e.trozos.forEach(piezas.audio.reproducir);
        }
      }
    };
    socket.onerror = (ev) => terminar('red', errorDeApertura(ev?.message));
    socket.onclose = () => terminar('red', 'red');
  });
}
