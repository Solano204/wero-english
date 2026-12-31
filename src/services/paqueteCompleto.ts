import AsyncStorage from '@react-native-async-storage/async-storage';
import { IMAGENES_RENOVADAS, PAQUETE_MINIMO_ARCHIVOS, esRutaDeMedio, pesoEstimado, rutaRemota } from '@/config/medios';
import { loadContent } from '@/data/contenido';
import { getEscenarios } from '@/data/escenarios';
import { getMediosPorPack } from '@/data/repos/frases';
import { rutasDescargadas } from '@/data/repos/medios';
import { rutaImagenActo } from '@/domain/aventura';
import { vigente } from './cuenta/consentimiento';
import { avanceBorrado } from './estadoBorrado';
import { registrarFalla } from './fallas';
import * as media from './media';
import { elegirPaquetes, type PlanPaquete } from '@/domain/paquetes';
import { bajarPaquete, pedirPaquetes, sacarPaquete } from './paquetesZip';

/**
 * Descargar todo Wero: cada audio e imagen de la app, para usarla sin internet.
 *
 * Primero los paquetes: zips por sección (paquetesZip.ts), de los que se saca solo lo que falta. Lo que no venga en uno, y
 * todo mientras no haya paquetes publicados, baja suelto por `media.descargar`. Un archivo que ya está no se vuelve a
 * pedir, y uno cortado a la mitad nunca pasa por bueno. Lo que se guarda es la intención
 * («quiero todo»): si se cierra la app o se va la red, sigue solo donde iba.
 */

/** Sin empezar, bajando, en pausa por la persona, esperando red o wifi, sin poder seguir, o todo en el teléfono. */
export type FasePaquete = 'quieto' | 'bajando' | 'pausado' | 'esperando' | 'fallo' | 'completo';

export interface EstadoPaquete {
  fase: FasePaquete;
  /** Cuánto va, en archivos, y cuántos son. Los de un zip cuentan mitad al bajarlo y mitad al sacarlos: la barra no se detiene. */
  hechos: number;
  total: number;
  /** Lo que falta bajar y lo que pesa todo Wero (bytes). Lo que ya está en el teléfono es la resta. */
  bytesFaltan: number;
  bytesTotal: number;
  /** El zip del que se están sacando los archivos: el número `paquete` de `de`. */
  preparando: { paquete: number; de: number } | null;
}

const CLAVE = 'wero:paquete-completo';
/** Descargas a la vez. La precarga de lo que se ve en pantalla lleva las suyas aparte. */
const A_LA_VEZ = 4;
/** Fallos seguidos con red para rendirse: el servidor no contesta, no es un archivo suelto. */
const FALLOS_SEGUIDOS = 8;
/** Cada cuánto se avisa el avance: no hace falta redibujar por archivo. */
const AVISO_MS = 400;
/** Cada cuánto se mira si la descarga ya se detuvo. */
const ESPERA_ALTO_MS = 50;
const DIA_MS = 86_400_000;
/** Tras un «Ahora no», cuánto se espera para volver a ofrecerlo en Inicio. */
const VOLVER_A_OFRECER_MS = 14 * DIA_MS;

interface Guardado {
  quiere: boolean;
  /** Cuándo se dijo «Ahora no» (ms), o null si nunca. */
  ofrecida: number | null;
}

let guardado: Guardado = { quiere: false, ofrecida: null };
let leido: Promise<void> | null = null;

function leerGuardado(): Promise<void> {
  leido ??= AsyncStorage.getItem(CLAVE)
    .then((crudo) => {
      if (crudo) guardado = { ...guardado, ...(JSON.parse(crudo) as Partial<Guardado>) };
    })
    .catch((e: unknown) => registrarFalla(e, 'paquete:leer'));
  return leido;
}

async function guardar(cambio: Partial<Guardado>): Promise<void> {
  await leerGuardado();
  guardado = { ...guardado, ...cambio };
  await AsyncStorage.setItem(CLAVE, JSON.stringify(guardado)).catch((e: unknown) => registrarFalla(e, 'paquete:guardar'));
}

/* ── Estado ── */

let estado: EstadoPaquete = { fase: 'quieto', hechos: 0, total: 0, bytesFaltan: 0, bytesTotal: 0, preparando: null };
const oyentes = new Set<() => void>();
let ultimoAviso = 0;

export function estadoPaquete(): EstadoPaquete {
  return estado;
}

export function suscribirPaquete(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

function poner(cambio: Partial<EstadoPaquete>, siempre = true): void {
  const ahora = Date.now();
  if (!siempre && ahora - ultimoAviso < AVISO_MS) return;
  ultimoAviso = ahora;
  estado = { ...estado, ...cambio };
  for (const oyente of oyentes) oyente();
}

/* ── Qué lleva el paquete ── */

function rutasEn(nodo: unknown, salida: Set<string>): void {
  if (typeof nodo === 'string') {
    if (esRutaDeMedio(nodo)) salida.add(nodo);
    return;
  }
  if (nodo && typeof nodo === 'object') for (const hijo of Object.values(nodo)) rutasEn(hijo, salida);
}

/** Todas las rutas que la app puede pedir y no vienen en el APK. Primero los audios: con ellos ya se puede practicar. */
export async function rutasDelPaquete(): Promise<string[]> {
  const todas = new Set<string>();
  for (const rutas of (await getMediosPorPack()).values()) for (const r of rutas) todas.add(r);
  const c = loadContent();
  for (const parte of [c.gramatica, c.phrasal, c.contracciones, c.cazalaEntradas, c.errores, c.fonemas, c.situaciones]) {
    rutasEn(parte, todas);
  }
  for (const esc of getEscenarios()) {
    rutasEn(esc, todas);
    for (const acto of esc.actos) todas.add(rutaImagenActo(esc.id, acto.id));
  }
  // La ilustración de un fonema ya no se muestra en ninguna pantalla.
  const lista = [...todas].filter((r) => !r.startsWith('img/fon/') && !media.isBundled(r));
  return [...lista.filter((r) => r.startsWith('aud/')), ...lista.filter((r) => !r.startsWith('aud/'))];
}

/* ── La descarga ── */

/** Cada corrida tiene su número: pausar o empezar otra lo cambia, y los que iban bajando se detienen al terminar su archivo. */
let corrida = 0;
let pendientes: string[] = [];
/** De las pendientes, las que ya estaban y cambiaron: bajan sueltas, no traen un zip entero. */
let renovadas: ReadonlySet<string> = new Set();
let enMarcha = false;

async function contarPendientes(): Promise<void> {
  const [rutas, bajadas] = await Promise.all([rutasDelPaquete(), rutasDescargadas()]);
  const yaEstan = new Set(bajadas);
  renovadas = new Set(Object.keys(IMAGENES_RENOVADAS).filter((r) => yaEstan.has(r) && !media.estaLocal(r)));
  pendientes = rutas.filter((r) => !yaEstan.has(r) || renovadas.has(r));
  poner({
    total: rutas.length,
    hechos: rutas.length - pendientes.length,
    bytesFaltan: peso(pendientes),
    bytesTotal: peso(rutas),
  });
}

const peso = (rutas: readonly string[]): number => rutas.reduce((suma, r) => suma + pesoEstimado(r), 0);

/** Baja un paquete y saca lo que falta. Uno dañado se baja otra vez, una sola. */
async function traerPaquete({ paquete, faltan }: PlanPaquete, preparando: EstadoPaquete['preparando'], mia: number): Promise<boolean> {
  const seguir = () => mia === corrida && media.redPermite();
  const porRemota = new Map(pendientes.map((r) => [rutaRemota(r), r]));
  const enPaquete = new Set(faltan.map((r) => porRemota.get(r)));
  const base = estado.total - pendientes.length;
  const pesoResto = peso(pendientes.filter((r) => !enPaquete.has(r)));
  const pesoSuyo = peso(pendientes) - pesoResto;
  const alAvanzar = (bytes: number) => {
    if (mia !== corrida) return;
    const bajado = bytes / paquete.bytes;
    poner({ hechos: base + Math.floor((faltan.length * bajado) / 2), bytesFaltan: pesoResto + pesoSuyo * (1 - bajado) });
  };
  let fin = await bajarPaquete(paquete, seguir, alAvanzar);
  if (fin === 'danado') fin = await bajarPaquete(paquete, seguir, alAvanzar);
  if (fin !== 'ok') {
    if (fin === 'danado') void registrarFalla(new Error(`paquete dañado: ${paquete.ruta}`), 'paquete:zip');
    return false;
  }
  const destinos = new Map(faltan.map((r) => [r, media.fileFor(porRemota.get(r) as string)]));
  const sacados = new Set<string>();
  if (mia === corrida) poner({ preparando });
  // Ya está en el teléfono: sacarlo no necesita red.
  const acabo = await sacarPaquete(paquete, destinos, () => mia === corrida, async (remotas) => {
    const rutas = remotas.map((r) => porRemota.get(r) as string);
    await media.anotarDescargados(rutas);
    for (const r of rutas) sacados.add(r);
    if (mia === corrida) poner({ hechos: base + Math.floor((faltan.length + sacados.size) / 2) }, false);
  });
  pendientes = pendientes.filter((r) => !sacados.has(r));
  // Lo que se está viendo y no tenía archivo se vuelve a dibujar.
  media.invalidate();
  if (mia === corrida) poner({ hechos: estado.total - pendientes.length, bytesFaltan: peso(pendientes), preparando: null });
  return acabo;
}

/** False si hay que detenerse aquí: se pausó, se fue la red o un paquete no se pudo bajar. */
async function bajarPaquetes(mia: number): Promise<boolean> {
  const deZip = pendientes.filter((r) => !renovadas.has(r)).map(rutaRemota);
  if (deZip.length < PAQUETE_MINIMO_ARCHIVOS) return true;
  const publicados = await pedirPaquetes();
  if (mia !== corrida) return false;
  if (publicados === 'no_existe') return true;
  let bien = Array.isArray(publicados);
  if (Array.isArray(publicados)) {
    for (const plan of elegirPaquetes(publicados, new Set(deZip), PAQUETE_MINIMO_ARCHIVOS)) {
      bien = await traerPaquete(plan, { paquete: publicados.indexOf(plan.paquete) + 1, de: publicados.length }, mia);
      if (!bien) break;
    }
  }
  if (!bien && mia === corrida) poner({ fase: media.redPermite() ? 'fallo' : 'esperando' });
  return bien;
}

async function bajarHasta(mia: number): Promise<void> {
  let seguidos = 0;
  const saltados: string[] = [];
  const trabajador = async () => {
    while (mia === corrida && seguidos < FALLOS_SEGUIDOS) {
      const ruta = pendientes.shift();
      if (ruta === undefined) return;
      estado = { ...estado, bytesFaltan: estado.bytesFaltan - pesoEstimado(ruta) };
      const ok = await media.descargar(ruta);
      if (ok) {
        seguidos = 0;
        poner({ hechos: estado.total - pendientes.length - saltados.length }, false);
        continue;
      }
      if (!media.redPermite()) {
        pendientes.unshift(ruta);
        estado = { ...estado, bytesFaltan: estado.bytesFaltan + pesoEstimado(ruta) };
        return;
      }
      seguidos += 1;
      saltados.push(ruta);
    }
  };
  await Promise.all(Array.from({ length: A_LA_VEZ }, trabajador));
  if (mia !== corrida) return;
  if (!media.redPermite() && pendientes.length > 0) poner({ fase: 'esperando' });
  else if (saltados.length > 0) {
    pendientes = [...saltados, ...pendientes];
    poner({ fase: 'fallo', hechos: estado.total - pendientes.length, bytesFaltan: peso(pendientes) });
  } else {
    poner({ fase: 'completo', hechos: estado.total, bytesFaltan: 0 });
    await guardar({ quiere: false });
  }
}

/** Sigue la descarga si hay con qué. Nunca lanza ni corre dos veces. */
async function correr(): Promise<void> {
  if (enMarcha || avanceBorrado()) return;
  enMarcha = true;
  const mia = ++corrida;
  try {
    const permiso = await vigente('descargas');
    // Se tocó «Pausar» mientras se preguntaba.
    if (mia !== corrida || !guardado.quiere) return;
    if (!permiso) return poner({ fase: 'quieto' });
    if (!media.redPermite()) return poner({ fase: 'esperando' });
    poner({ fase: 'bajando', preparando: null });
    await contarPendientes();
    if (mia === corrida && (await bajarPaquetes(mia)) && mia === corrida) await bajarHasta(mia);
  } catch (e) {
    void registrarFalla(e, 'paquete:descargar');
    if (mia === corrida) poner({ fase: 'fallo' });
  } finally {
    enMarcha = false;
    // Se pidió otra vez mientras la corrida anterior terminaba su último archivo.
    if (mia !== corrida && guardado.quiere && estado.fase === 'bajando') void correr();
  }
}

/** Al volver la red (o al apagar «Solo con wifi»), lo que esperaba sigue. */
media.suscribir(() => {
  if (guardado.quiere && estado.fase === 'esperando' && media.redPermite()) void correr();
});

/** «Descargar todo» o «Seguir»: con red empieza ya; sin red queda anotado y empieza cuando haya. Pide el consentimiento antes. */
export async function descargarTodo(): Promise<void> {
  if (avanceBorrado()) return;
  await guardar({ quiere: true });
  if (enMarcha) return poner({ fase: 'bajando' });
  await correr();
}

export async function pausarPaquete(): Promise<void> {
  corrida += 1;
  poner({ fase: 'pausado' });
  await guardar({ quiere: false });
}

/** Para poder borrar: pausa la descarga y espera a que suelte el archivo que lleva. */
export async function detenerPaquete(): Promise<void> {
  await leerGuardado();
  if (guardado.quiere || enMarcha) await pausarPaquete();
  while (enMarcha) await new Promise((r) => setTimeout(r, ESPERA_ALTO_MS));
}

/** Después de borrar: como si nunca se hubiera descargado. */
export async function reiniciarPaquete(): Promise<void> {
  poner({ fase: 'quieto', preparando: null });
  await revisarPaquete();
}

/** Al abrir la app: si la descarga quedó a medias, sigue sola. */
export async function reanudarPaquete(): Promise<void> {
  await leerGuardado();
  if (guardado.quiere) await correr();
}

/** Cuenta lo que hay sin bajar nada (la pantalla Descargas). Mientras baja, el conteo ya está al día. */
export async function revisarPaquete(): Promise<void> {
  if (enMarcha) return;
  await leerGuardado();
  await contarPendientes();
  if (enMarcha) return;
  if (pendientes.length === 0) poner({ fase: 'completo' });
  else if (guardado.quiere && !media.redPermite()) poner({ fase: 'esperando' });
  else if (estado.fase === 'completo') poner({ fase: 'quieto' });
}

/* ── El ofrecimiento de Inicio ── */

/** ¿Se ofrece bajar todo? Nunca si ya se pidió, ni en los 14 días que siguen a un «Ahora no». */
export async function tocaOfrecer(ahora = Date.now()): Promise<boolean> {
  await leerGuardado();
  if (guardado.quiere) return false;
  return guardado.ofrecida === null || ahora - guardado.ofrecida >= VOLVER_A_OFRECER_MS;
}

export function ahoraNo(ahora = Date.now()): Promise<void> {
  return guardar({ ofrecida: ahora });
}
