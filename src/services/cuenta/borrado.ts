import AsyncStorage from '@react-native-async-storage/async-storage';
import { initProgress } from '@/data/repos/progreso';
import { saveSetting } from '@/data/repos/ajustes';
import { packsSoloSuyos, vaciarTablasDelUsuario } from '@/data/repos/borrado';
import { borrarUsuario, renovarSemilla } from '@/data/repos/usuarios';
import { olvidarSemilla } from '@/data/semilla/semillaAleatoria';
import * as downloads from '@/services/descargas';
import * as consentimiento from './consentimiento';
import { signOut } from './auth';
import { CLAVE_ANUNCIOS } from '@/services/anuncios';
import { borrarGrabaciones } from '@/services/audio/grabaciones';
import { borrarHistorialVoz } from '@/services/historialVoz';
import { borrarDificiles } from '@/services/palabrasDificiles';
import { borrarReportes } from '@/services/reportesWero';
import type { User } from '@/types';

/**
 * Borrar datos del teléfono, en serio. En el Worker de voz solo se queda el tiempo usado (así borrar la cuenta no
 * regala otra prueba); de sus sesiones se encarga olvidarCuentaDeVoz. Dos flujos (Ajustes, sección Legal):
 *
 *  - borrarCuenta: el usuario y TODO lo suyo, sus consentimientos y la sesión.
 *  - borrarMisDatos: todo el avance, pero la persona sigue con su sesión (con Google o con usuario
 *    y contraseña). Sin cuenta, el perfil local completo se va y se empieza uno nuevo.
 *
 * El SQL vive en data/repos/borrado.ts.
 */

/** Marcas por usuario que viven en AsyncStorage y no en la base (ver practicar/celebracion.ts). */
const CELEBRACIONES = ['meta', 'reto', 'record'] as const;

/** Borra el avance y todo lo que cuelga del usuario, sin tocar la fila del usuario. */
async function vaciarUsuario(usuarioId: number): Promise<void> {
  for (const packId of await packsSoloSuyos(usuarioId)) {
    await downloads.deletePackMedia(usuarioId, packId);
  }
  await vaciarTablasDelUsuario(usuarioId);
  borrarGrabaciones(usuarioId);
  // The text of the voice conversations with Wero.
  await borrarHistorialVoz(usuarioId);
  // The words saved in «Practica una palabra».
  await borrarDificiles(usuarioId);
  // What was reported of Wero and has not been sent yet.
  await borrarReportes(usuarioId);
  await AsyncStorage.multiRemove([
    ...CELEBRACIONES.map((t) => `wero:${t}-celebrada:${usuarioId}`),
    // Las nuevas que la última sesión de Estudiar dejó sin contestar (useSessionStore).
    `wero:nuevas-sin-contestar:${usuarioId}`,
    `wero:ultimas-al-azar:${usuarioId}`,
    CLAVE_ANUNCIOS,
  ]);
}

/** Tras un borrado de datos se vuelve a Practicar, no al onboarding: la persona ya lo conoce. */
async function empezarLimpio(usuarioId: number): Promise<void> {
  await initProgress(usuarioId);
  await saveSetting(usuarioId, 'onboardingHecho', true);
}

/**
 * La cuenta y TODO lo suyo: avance, racha, mazo, atoradas, niveles, lecturas, ajustes, registros
 * de packs (y sus archivos si nadie más los usa), sus marcas en AsyncStorage, los consentimientos
 * del teléfono y la sesión guardada. Quien llama cierra además la sesión de Google en la app.
 */
export async function borrarCuenta(usuarioId: number): Promise<void> {
  await vaciarUsuario(usuarioId);
  await borrarUsuario(usuarioId);
  olvidarSemilla(usuarioId);
  await consentimiento.borrarTodos();
  await signOut();
}

/**
 * Todo el avance, conservando la sesión: el mismo usuario (siempre con Google, ver domain/sesion.ts) con el avance en
 * ceros.
 */
export async function borrarMisDatos(usuario: User): Promise<User> {
  await vaciarUsuario(usuario.id);
  // Semilla nueva: empieza como usuario nuevo, con otro orden de frases nuevas.
  await renovarSemilla(usuario.id);
  olvidarSemilla(usuario.id);
  await empezarLimpio(usuario.id);
  return usuario;
}
