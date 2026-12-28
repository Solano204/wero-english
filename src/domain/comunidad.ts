import type { Nivel } from '@/types';

/**
 * «Frases de la comunidad»: las que la gente comenta y Javier aprueba. Llegan desde R2 sin APK nuevo, en un paquete por
 * versión (`comunidad/vN/frases.json`), y viven en `entrada` como cualquier otra, con ids que el catálogo nunca usa.
 * Todo puro: aquí se decide si un paquete sirve. Lo arma scripts/comunidad.mjs, con estas mismas reglas.
 */

/** Los ids del catálogo del APK quedan abajo; de aquí en adelante, los de la comunidad. */
export const ID_COMUNIDAD = 1_000_000;
export const esComunidad = (id: number): boolean => id >= ID_COMUNIDAD;
export const PACK_COMUNIDAD = 'comunidad';
/** Vive en un mundo que ya existe: así tiene ícono, color y lugar en Progreso. */
export const MUNDO_COMUNIDAD = 'calle';
export const NOMBRE_COMUNIDAD = 'Frases de la comunidad';
export const DESCRIPCION_COMUNIDAD = 'Las que ustedes comentan en los videos';
/** Cada cuánto se pregunta si hay paquete nuevo. */
export const REVISAR_CADA_MS = 6 * 3_600_000;
/** Cuántas nuevas de la comunidad se suman al día si el paquete no dice otra cosa. */
export const COMUNIDAD_POR_DIA = 2;
const TOPE_POR_DIA = 10;

export const RUTA_MANIFEST = 'comunidad/manifest.json';
export const rutaPaquete = (version: number): string => `comunidad/v${version}/frases.json`;

export interface ManifestComunidad {
  version: number;
  /** sha256 (hex) del texto de frases.json: un paquete cortado o dañado no pasa. */
  sha256: string;
}

export interface FraseComunidad {
  id: number;
  en: string;
  es: string;
  explicacion: string;
  /** Con @. Null si pidió quitar su crédito. */
  usuario: string | null;
  nivel: Nivel;
  /** AAAA-MM-DD. */
  fecha: string;
  audio_en: string;
  audio_es: string;
  imagen: string | null;
}

/** Lo que se puede corregir de una frase del catálogo sin APK nuevo: explicación, traducciones y su audio en español. */
export const CAMPOS_CORREGIBLES = ['note', 'spanish', 'spanish_main', 'es_neutro', 'no_usar_cuando', 'audio_es'] as const;
export type CampoCorregible = (typeof CAMPOS_CORREGIBLES)[number];

export interface CorreccionComunidad {
  id: number;
  campos: Partial<Record<CampoCorregible, string>>;
}

export interface PaqueteComunidad {
  version: number;
  porDia: number;
  /** Audios que todavía no están en el bucket: no se esperan, y mientras suena la voz del teléfono. */
  pendientes: string[];
  frases: FraseComunidad[];
  correcciones: CorreccionComunidad[];
}

/** Un usuario de TikTok, Instagram o YouTube: con @, sin espacios. Un nombre real con apellido no cabe. */
const USUARIO = /^@[A-Za-z0-9_][A-Za-z0-9_.-]{1,29}$/;
export const usuarioValido = (u: string): boolean => USUARIO.test(u) && !u.endsWith('.');

type Objeto = Record<string, unknown>;
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v);
const esTexto = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const esEntero = (v: unknown, min: number, max: number = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
/** Los medios de la comunidad viven en su propia carpeta y en ningún otro lado. */
const RUTA_COMUNIDAD = { aud: /^aud\/com\/[A-Za-z0-9_-]+\.mp3$/, img: /^img\/com\/[A-Za-z0-9_-]+\.webp$/ } as const;
const esMedio = (v: unknown, carpeta: 'aud' | 'img'): v is string => typeof v === 'string' && RUTA_COMUNIDAD[carpeta].test(v);

export function leerManifest(v: unknown): ManifestComunidad | null {
  if (!esObjeto(v) || !esEntero(v.version, 1) || typeof v.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(v.sha256)) return null;
  return { version: v.version, sha256: v.sha256 };
}

function leerFrase(v: unknown): FraseComunidad | null {
  if (!esObjeto(v)) return null;
  const { id, en, es, explicacion, usuario, nivel, fecha, audio_en, audio_es, imagen } = v;
  if (!esEntero(id, ID_COMUNIDAD) || !esTexto(en) || !esTexto(es) || !esTexto(explicacion) || !esEntero(nivel, 1, 3)) return null;
  if (usuario !== null && !(typeof usuario === 'string' && usuarioValido(usuario))) return null;
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  if (!esMedio(audio_en, 'aud') || !esMedio(audio_es, 'aud') || (imagen !== null && !esMedio(imagen, 'img'))) return null;
  return { id, en, es, explicacion, usuario, nivel: nivel as Nivel, fecha, audio_en, audio_es, imagen };
}

function leerCorreccion(v: unknown): CorreccionComunidad | null {
  if (!esObjeto(v) || !esEntero(v.id, 1, ID_COMUNIDAD - 1) || !esObjeto(v.campos)) return null;
  const campos: CorreccionComunidad['campos'] = {};
  for (const [clave, valor] of Object.entries(v.campos)) {
    const campo = CAMPOS_CORREGIBLES.find((c) => c === clave);
    if (!campo || !esTexto(valor) || (campo === 'audio_es' && !esMedio(valor, 'aud'))) return null;
    campos[campo] = valor;
  }
  return Object.keys(campos).length > 0 ? { id: v.id, campos } : null;
}

/** El paquete, o null si algo no cuadra: una sola frase mala tira todo, para no quedarse nunca con la mitad. */
export function leerPaquete(v: unknown, version: number): PaqueteComunidad | null {
  if (!esObjeto(v) || v.version !== version || !Array.isArray(v.frases) || !Array.isArray(v.correcciones)) return null;
  const porDia = v.porDia ?? COMUNIDAD_POR_DIA;
  if (!esEntero(porDia, 0, TOPE_POR_DIA)) return null;
  const pendientes = v.pendientes ?? [];
  if (!Array.isArray(pendientes) || !pendientes.every((r): r is string => esMedio(r, 'aud'))) return null;
  const frases = v.frases.map(leerFrase);
  const correcciones = v.correcciones.map(leerCorreccion);
  if (frases.includes(null) || correcciones.includes(null)) return null;
  const listas = { frases: frases as FraseComunidad[], correcciones: correcciones as CorreccionComunidad[] };
  if (Object.values(listas).some((l) => new Set(l.map((x) => x.id)).size !== l.length)) return null;
  return { version, porDia, pendientes, ...listas };
}

/** Un paquete guardado como texto; null si no hay o no se entiende. */
export function paqueteDeTexto(texto: string | null): PaqueteComunidad | null {
  if (!texto) return null;
  try {
    const v: unknown = JSON.parse(texto);
    return esObjeto(v) && esEntero(v.version, 1) ? leerPaquete(v, v.version) : null;
  } catch {
    return null;
  }
}

/** Las columnas de `entrada` de una frase de la comunidad. Las que no se saben (IPA) van vacías y no se muestran. */
export function filaDeFrase(f: FraseComunidad): Record<string, string | number | null> {
  const palabras = f.en.trim().split(/\s+/).length;
  return {
    id: f.id, phrase: f.en, phrase_tts: f.en, phrase_alt: null, ipa: '', ipa_note: null,
    spanish: f.es, spanish_main: f.es, es_neutro: f.es, note: f.explicacion,
    topic: PACK_COMUNIDAD, block: NOMBRE_COMUNIDAD, volume: 0,
    tipo: palabras === 1 ? 'palabra' : 'frase', nivel: f.nivel, vigencia: 'estable', registro: 'informal',
    tiempo_verbal: 'ninguno', word_count: palabras,
    vulgaridad: 0, vulgaridad_en: 0, vulgaridad_es: 0, vulgar_marks: '[]', no_usar_cuando: null,
    pack_id: PACK_COMUNIDAD, mundo: MUNDO_COMUNIDAD, pack_final: PACK_COMUNIDAD,
    duplicate_of: null, is_canonical: 1, revisar: 0,
    escena_imagen: null, completar_palabra: null, completar_distractores: '[]', regla_grupo: null, palabras_practica: '[]',
    audio_en: f.audio_en, audio_es: f.audio_es, imagen: f.imagen, especializado: null, distractores: null,
    credito: f.usuario, fecha: f.fecha,
  };
}

/**
 * De las candidatas (sin estudiar, primero las que ya salieron hoy), las de una sesión: las de hoy vuelven sin gastar
 * cupo y las demás entran hasta completar `porDia` distintas en el día.
 */
export function elegirComunidad<T extends { id: number }>(candidatas: readonly T[], salieronHoy: readonly number[], porDia: number): T[] {
  const hoy = new Set(salieronHoy);
  const deHoy = candidatas.filter((c) => hoy.has(c.id));
  const otras = candidatas.filter((c) => !hoy.has(c.id)).slice(0, Math.max(0, porDia - hoy.size));
  return [...deHoy, ...otras].slice(0, porDia);
}

export const textoCredito = (usuario: string): string => `💬 Frase de ${usuario}`;

/** El correo ya escrito para pedir que se quite una frase: con su id, para encontrarla sin preguntar nada más. */
export function enlaceQuitar(correo: string, id: number, frase: string): string {
  const asunto = encodeURIComponent(`Quitar mi frase de Wero (${id})`);
  const cuerpo = encodeURIComponent(`Hola. Esta frase es mía y quiero que la quiten de Wero.\n\nFrase: ${frase}\nNúmero: ${id}\nMi usuario: `);
  return `mailto:${correo}?subject=${asunto}&body=${cuerpo}`;
}

export const textoAviso = (n: number): string =>
  n === 1 ? '🎉 1 frase nueva de la comunidad' : `🎉 ${n} frases nuevas de la comunidad`;
