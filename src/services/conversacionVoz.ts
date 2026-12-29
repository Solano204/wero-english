import { VOZ } from '@/config/voz';
import {
  detalleDeCierre,
  errorDeApertura,
  errorDeSaldo,
  esSaldo,
  leerMensaje,
  mensajeAudio,
  saldoDelModo,
  urlDelSocket,
  type ErrorConexion,
  type EventoVoz,
  type MotivoFin,
  sesionUtil,
  type SaldoServidor,
  type SesionVoz,
} from '@/domain/vozEnVivo';
import type { ErrorVoz } from '@/domain/transcripcionVoz';
import { permisoMicrofono } from '@/services/audio/nativo';
import { canjearSesionDeVoz as canjear } from '@/services/canjeSesionVoz';
import { guardarSesionVoz, leerSesionVoz, olvidarSesionVoz } from '@/services/sesionVoz';
import { tokenDeEntrada } from '@/services/tokenGoogle';
import * as googleAuth from '@modules/wero-google-auth';
import * as audioVoz from '@modules/wero-voz-audio';

export type { ErrorConexion, MotivoFin, SaldoServidor };

/** What happens in a conversation that the screen cares about, besides the audio. */
export type SucesoVoz =
  | { tipo: 'texto'; quien: 'tu' | 'wero'; texto: string }
  | { tipo: 'turno' }
  | { tipo: 'interrumpido' }
  | { tipo: 'revision'; turno: number; dijo: string; errores: ErrorVoz[] }
  | { tipo: 'sin_revisar'; turno: number; dijo: string }
  | { tipo: 'traduccion'; dijo: string; es: string };
export type ResultadoConexion =
  | { ok: true; cerrar: () => void; saldo: SaldoServidor }
  | { ok: false; error: ErrorConexion };

export interface SocketVoz {
  send: (texto: string) => void;
  close: () => void;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onerror: ((ev: { message?: unknown }) => void) | null;
  onclose: ((ev?: { code?: unknown; reason?: unknown }) => void) | null;
}

/** Everything the session touches outside itself. The check swaps these for fakes; the app uses `piezasReales`. */
export interface PiezasVoz {
  /**
   * A fresh Google idToken (they expire within the hour) and whose it is, or null when nobody is signed in. On a phone
   * with several Google accounts this shows Google's account chooser, so it is only asked when the person taps to talk.
   */
  token: () => Promise<{ idToken: string; sub: string } | null>;
  permiso: () => Promise<boolean>;
  /** The Worker's voice session kept on the phone for each account: with it, nobody is asked anything. */
  sesion: {
    leer: (sub: string) => Promise<SesionVoz | null>;
    guardar: (sub: string, sesion: SesionVoz) => Promise<void>;
    olvidar: (sub: string) => Promise<void>;
  };
  /** A fresh idToken for exactly this account (by email), asked without showing anything. Null if it cannot be had quietly. */
  tokenSilencioso: (correo: string) => Promise<{ idToken: string; sub: string } | null>;
  /** The idToken from signing in a moment ago, if any: it avoids asking Android again. */
  tokenDeEntrada: (sub: string) => string | null;
  /** POST without a body. */
  enviar: (url: string, cabeceras: Record<string, string>) => Promise<{ status: number; cuerpo: unknown }>;
  ahora: () => number;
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
  sesion: { leer: leerSesionVoz, guardar: guardarSesionVoz, olvidar: olvidarSesionVoz },
  tokenSilencioso: (correo) => googleAuth.tokenDeCuenta(correo),
  tokenDeEntrada,
  enviar: async (url, cabeceras) => {
    const r = await fetch(url, { method: 'POST', headers: cabeceras });
    return { status: r.status, cuerpo: await r.json().catch(() => null) };
  },
  ahora: () => Date.now(),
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
export async function saldoServidor(piezas: PiezasVoz = piezasReales, sub: string | null = null): Promise<SaldoServidor | null> {
  if (!servicioConfigurado()) return null;
  try {
    // Without a conversation in this run, the voice session kept on the phone can still ask, as quietly as before.
    const guardada = ultimoToken || !sub ? null : await piezas.sesion.leer(sub).catch(() => null);
    const token = ultimoToken ?? (sesionUtil(guardada, piezas.ahora()) ? guardada.token : null);
    if (!token) return null;
    const r = await piezas.pedir(`${VOZ.workerUrl}/voz/saldo`, cabecerasDe(token));
    return r.status === 200 && esSaldo(r.cuerpo) ? r.cuerpo : null;
  } catch {
    return null;
  }
}

/** The Google account the person is signed in to the app with. */
export interface CuentaDeVoz {
  sub: string;
  correo: string | null;
}

/** The sign-in trade (see canjeSesionVoz.ts), with this session's own pieces. */
export const canjearSesionDeVoz = (sub: string, idToken: string, piezas: PiezasVoz = piezasReales): Promise<SesionVoz | null> =>
  canjear(sub, idToken, piezas.enviar, piezas.sesion.guardar);

type Credencial = { ok: true; token: string; guardada: boolean } | { ok: false; error: ErrorConexion };

/**
 * Proves to the Worker which account this is, as quietly as possible: the session kept on the phone; failing that the
 * idToken from signing in a moment ago; and only then Android, which may show Google's account chooser. Whatever
 * Google token is used must be of the account the person signed in with, and is traded for a session to keep.
 */
export async function credencialDe(cuenta: CuentaDeVoz, piezas: PiezasVoz, sinGuardada = false): Promise<Credencial> {
  const { sub } = cuenta;
  if (!sinGuardada) {
    const guardada = await piezas.sesion.leer(sub).catch(() => null);
    if (sesionUtil(guardada, piezas.ahora())) return { ok: true, token: guardada.token, guardada: true };
  }
  let idToken = piezas.tokenDeEntrada(sub);
  if (!idToken && cuenta.correo) {
    // Already signed in to the app: the token is asked for that exact account, with no list to choose from.
    const callado = await piezas.tokenSilencioso(cuenta.correo).catch(() => null);
    if (callado && callado.sub === sub) idToken = callado.idToken;
  }
  if (!idToken) {
    // Last resort, only when nothing quiet worked: Android's own sheet.
    const credencial = await piezas.token();
    if (!credencial) return { ok: false, error: 'sesion' };
    if (credencial.sub !== sub) return { ok: false, error: 'otra_cuenta' };
    idToken = credencial.idToken;
  }
  // Trading it for a session is best effort: without it this conversation still opens, with Google's token.
  const sesion = await canjearSesionDeVoz(sub, idToken, piezas);
  return { ok: true, token: sesion?.token ?? idToken, guardada: false };
}

/**
 * Opens the conversation: checks the session and the minutes before touching the microphone, waits for the model to be
 * ready, and only then lets audio flow both ways. `alTerminar` fires when the conversation ends on its own (the Worker
 * cut it or the connection dropped); it never fires after `cerrar()`. `cuenta` is the Google account the person is
 * signed in with: the minutes are charged to the account of the token, so a token of another account is refused.
 */
export async function abrirConversacion(
  cuenta: CuentaDeVoz | null,
  alTerminar: (motivo: MotivoFin, detalle: string) => void = () => undefined,
  piezas: PiezasVoz = piezasReales,
  /** Text as it is said, the end of each turn, interruptions and corrections: what the screen draws. */
  alSuceso: (suceso: SucesoVoz) => void = () => undefined,
  /** The word to practice. Empty: free talk. */
  palabra = ''
): Promise<ResultadoConexion> {
  if (!servicioConfigurado() || !piezas.audio.disponible) return { ok: false, error: 'no_disponible' };
  if (!cuenta?.sub) return { ok: false, error: 'sesion' };
  const subDeLaCuenta = cuenta.sub;

  let token: string;
  let saldo: { status: number; cuerpo: unknown };
  try {
    let credencial = await credencialDe(cuenta, piezas);
    if (!credencial.ok) return { ok: false, error: credencial.error };
    saldo = await piezas.pedir(`${VOZ.workerUrl}/voz/saldo`, cabecerasDe(credencial.token));
    // The Worker no longer accepts the session kept on the phone: it is dropped and the account is proven again.
    if (saldo.status === 401 && credencial.guardada) {
      await piezas.sesion.olvidar(subDeLaCuenta).catch(() => undefined);
      credencial = await credencialDe(cuenta, piezas, true);
      if (!credencial.ok) return { ok: false, error: credencial.error };
      saldo = await piezas.pedir(`${VOZ.workerUrl}/voz/saldo`, cabecerasDe(credencial.token));
    }
    token = credencial.token;
    ultimoToken = token;
  } catch {
    return { ok: false, error: 'red' };
  }
  const delModo = esSaldo(saldo.cuerpo) ? saldoDelModo(saldo.cuerpo, palabra ? 'palabra' : 'libre') : saldo.cuerpo;
  if (delModo === null) return { ok: false, error: 'no_disponible' };
  const errorSaldo = errorDeSaldo(saldo.status, delModo);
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
    const terminar = (motivo: MotivoFin, error: ErrorConexion, detalle = ''): void => {
      if (fase === 'terminada') return;
      const estaba = fase;
      apagar();
      if (estaba === 'abriendo') resolver({ ok: false, error });
      else alTerminar(motivo, detalle);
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
      antesDeAbrir.splice(0).forEach(atender);
    };

    /** Practicing a word, Wero speaks first: what arrives while the microphone is still opening waits here. */
    const antesDeAbrir: EventoVoz[] = [];
    const atender = (e: EventoVoz): void => {
      if (e.tipo === 'interrumpido') {
        piezas.audio.vaciar();
        alSuceso({ tipo: 'interrumpido' });
      } else if (e.tipo === 'audio') e.trozos.forEach(piezas.audio.reproducir);
      else if (e.tipo === 'texto') alSuceso({ tipo: 'texto', quien: e.quien, texto: e.texto });
      else if (e.tipo === 'turno') alSuceso({ tipo: 'turno' });
      else if (e.tipo === 'revision' || e.tipo === 'sin_revisar' || e.tipo === 'traduccion') alSuceso(e);
    };

    try {
      socket = piezas.abrirSocket(urlDelSocket(VOZ.workerUrl, palabra), cabecerasDe(token));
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
          terminar(e.motivo, e.motivo === 'sin_minutos' || e.motivo === 'tope_global' ? e.motivo : 'red', e.detalle);
        } else if (e.tipo === 'lista') {
          if (!pidioEmpezar) {
            pidioEmpezar = true;
            void empezar();
          }
        } else if (fase === 'hablando') atender(e);
        else if (pidioEmpezar) antesDeAbrir.push(e);
      }
    };
    socket.onerror = (ev) => terminar('red', errorDeApertura(ev?.message), detalleDeCierre('conexión', undefined, typeof ev?.message === 'string' ? ev.message : ''));
    socket.onclose = (ev) => terminar('red', 'red', detalleDeCierre('conexión', ev?.code, ev?.reason));
  });
}
