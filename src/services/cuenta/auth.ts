import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initProgress } from '@/data/repos/progreso';
import { rescatarInvitadoSiAplica } from '@/data/repos/rescateInvitado';
import * as usuarios from '@/data/repos/usuarios';
import * as consentimiento from './consentimiento';
import { filaAUsuario } from '@/data/repos/usuarios';
import type { AuthError, PerfilGoogle, User } from '@/types';

/**
 * Cuentas locales, sin servidor: la entrada es con Google. Los perfiles «invitado_*» heredados
 * siguen existiendo para rescatarlos al vincular; su contraseña aleatoria nunca se usa para entrar.
 */

const SESSION_KEY = 'wero.session.userId';

export class AuthFailure extends Error {
  constructor(public readonly code: AuthError) {
    super(code);
    this.name = 'AuthFailure';
  }
}

async function hash(password: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}::${password}`
  );
}

function makeSalt(): string {
  const bytes = Crypto.getRandomBytes(16);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Recupera la sesión guardada. Se llama en el arranque. */
/**
 * Lo que el arranque lee de AsyncStorage, en una sola ida (multiGet): la sesión guardada y el consentimiento de
 * Google (solo se usa si no hay sesión, para la entrada automática).
 */
export async function leerArranque(): Promise<{ sesion: string | null; googleVigente: boolean }> {
  const pares = await AsyncStorage.multiGet([SESSION_KEY, consentimiento.clave('google')]);
  const valor = (k: string) => pares.find(([llave]) => llave === k)?.[1] ?? null;
  return {
    sesion: valor(SESSION_KEY),
    googleVigente: consentimiento.esVigente(consentimiento.desdeCrudo(valor(consentimiento.clave('google')))),
  };
}

/** El usuario de la sesión guardada. `raw`: la sesión ya leída (leerArranque); sin ella, se lee aquí. */
export async function restoreSession(raw?: string | null): Promise<User | null> {
  if (raw === undefined) raw = await AsyncStorage.getItem(SESSION_KEY);
  if (!raw) return null;

  const id = Number(raw);
  if (!Number.isFinite(id)) return null;

  const row = await usuarios.usuarioPorId(id);

  if (!row) {
    await AsyncStorage.removeItem(SESSION_KEY);
    return null;
  }
  return filaAUsuario(row);
}

export async function signOut(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function listUsers(): Promise<string[]> {
  return usuarios.nombresDeUsuario();
}

/** El usuario local (sin Google) que se usó más recientemente en este teléfono, si hay alguno. */
export async function cuentaLocalParaVincular(): Promise<{ id: number; username: string } | null> {
  return usuarios.localSinGoogle();
}

export type ResultadoGoogle =
  | { tipo: 'entro'; usuario: User }
  | { tipo: 'ofrecer_vincular'; candidato: { id: number; username: string } };

/**
 * Con el perfil que ya devolvió iniciarSesion() nativo: si ese google_sub
 * ya tiene cuenta aquí, entra directo. Si no, y hay una cuenta local sin
 * vincular, deja que la pantalla ofrezca "Vincular tu avance" antes de
 * decidir (vincularGoogle o crearCuentaGoogle). Sin ninguna cuenta local,
 * crea una nueva de una vez: no hay nada que ofrecer vincular.
 */
export async function resolverGoogle(perfil: PerfilGoogle): Promise<ResultadoGoogle> {
  const existente = await usuarios.usuarioPorGoogle(perfil.sub);
  if (existente) {
    const now = Date.now();
    await usuarios.actualizarPerfilGoogle(existente.id, perfil, now);
    await persistSession(existente.id);
    return { tipo: 'entro', usuario: filaAUsuario({ ...existente, last_login: now, email: perfil.email, nombre: perfil.nombre, foto: perfil.foto }) };
  }

  const candidato = await cuentaLocalParaVincular();
  if (candidato) return { tipo: 'ofrecer_vincular', candidato };

  return { tipo: 'entro', usuario: await crearCuentaGoogle(perfil) };
}

/** Vincula el perfil de Google a una cuenta local que YA existe: todo su avance se queda igual, solo cambia cómo entra. */
export async function vincularGoogle(usuarioId: number, perfil: PerfilGoogle): Promise<User> {
  if (await usuarios.googleDeOtro(perfil.sub, usuarioId)) throw new AuthFailure('google_vinculado_otro');

  const now = Date.now();
  await usuarios.guardarVinculoGoogle(usuarioId, perfil, now);
  await persistSession(usuarioId);

  const row = await usuarios.usuarioPorId(usuarioId);
  if (!row) throw new AuthFailure('desconocido');
  return filaAUsuario(row);
}

/** Cuenta nueva para un perfil de Google que nunca se había visto en este teléfono, sin vincular nada existente. */
export async function crearCuentaGoogle(perfil: PerfilGoogle): Promise<User> {
  const salt = makeSalt();
  const pass = await hash(makeSalt(), salt);
  const now = Date.now();

  const id = await usuarios.insertarUsuarioGoogle(perfil, pass, salt, now);
  await rescatarInvitadoSiAplica(id);
  await initProgress(id);
  await persistSession(id);

  return {
    id,
    username: `google:${perfil.sub}`,
    created_at: now,
    last_login: now,
    google_sub: perfil.sub,
    email: perfil.email,
    nombre: perfil.nombre,
    foto: perfil.foto,
  };
}

async function persistSession(id: number): Promise<void> {
  await AsyncStorage.setItem(SESSION_KEY, String(id));
}
