/** Lo puro de scripts/comunidad.mjs: leer la lista, validar cada frase y armar el paquete. Sin disco ni red. */
import crypto from 'node:crypto';
import { groseriasEn } from './groserias.mjs';
import { importarTs } from './importarTs.mjs';

const { CAMPOS_CORREGIBLES, ID_COMUNIDAD, leerPaquete, usuarioValido } = await importarTs('src/domain/comunidad.ts');
const { normalizeAnswer } = await importarTs('src/domain/texto.ts');
const { rutaLenta } = await importarTs('src/config/medios.ts');
export { CAMPOS_CORREGIBLES, ID_COMUNIDAD };

const LARGO = { en: 120, es: 160, explicacion: 300 };
export const ESTADO_VACIO = { version: 0, siguienteId: ID_COMUNIDAD, porDia: 2, ids: {}, retiradas: {}, frases: [], correcciones: {}, medios: [], porBorrar: [] };

export const sha256 = (dato) => crypto.createHash('sha256').update(dato).digest('hex');
/** Dos frases son la misma si suenan igual: sin mayúsculas, acentos ni signos. */
export const claveDe = (en) => normalizeAnswer(en);
/** La de una retirada se guarda como huella: ni su texto se queda. */
export const huella = (en) => sha256(claveDe(en));
/** Un número que depende del contenido: si el texto o la imagen cambian, cambia el nombre del archivo. */
const marca = (dato) => `v${parseInt(sha256(dato).slice(0, 10), 16)}`;

/** Excel en español guarda con «;» y a veces sin UTF-8. */
export function textoDe(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

export function leerCsv(texto) {
  const separador = (texto.split('\n', 1)[0].match(/;/g) ?? []).length > 0 ? ';' : ',';
  const filas = [];
  let fila = [];
  let campo = '';
  let citado = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (citado) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') citado = false;
      else campo += c;
    } else if (c === '"' && campo === '') citado = true;
    else if (c === separador) { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (citado) throw new Error('una comilla de la lista se quedó sin cerrar');
  if (campo !== '' || fila.length > 0) filas.push([...fila, campo]);
  const [cabeza = [], ...resto] = filas.filter((f) => f.some((x) => x.trim() !== ''));
  const nombres = cabeza.map((n) => claveDe(n));
  return resto.map((f) => Object.fromEntries(nombres.map((n, i) => [n, (f[i] ?? '').trim()])));
}

/** Los nombres de columna de la lista → los de la app. */
export function aFrase(fila) {
  const f = Object.fromEntries(Object.entries(fila).map(([k, v]) => [claveDe(k), String(v ?? '').trim()]));
  const corta = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(f.fecha ?? '');
  return {
    en: f.ingles ?? '', es: f.traduccion ?? '', explicacion: f.explicacion ?? '', usuario: f.usuario ?? '',
    nivel: Number(f.nivel), fecha: corta ? `${corta[3]}-${corta[2].padStart(2, '0')}-${corta[1].padStart(2, '0')}` : f.fecha ?? '',
    revisada: claveDe(f.revisada ?? '') === 'si',
  };
}

const fechaReal = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().startsWith(f);
/** Un correo, un enlace o un teléfono: nada de eso se publica. */
const DATO_PERSONAL = /@|https?:|www\.|(?:\d[\s.-]?){7,}/i;

/** Por qué no entra un texto; vacío si está bien. */
export function problemasDeTexto(campos) {
  const p = [];
  for (const [campo, texto] of Object.entries(campos)) {
    if (!texto) p.push(`falta ${NOMBRE[campo]}`);
    else if (texto.length > LARGO[campo]) p.push(`${NOMBRE[campo]} pasa de ${LARGO[campo]} letras`);
    if (DATO_PERSONAL.test(texto)) p.push(`${NOMBRE[campo]} trae un enlace, correo, usuario o teléfono`);
    const malas = groseriasEn(texto);
    if (malas.length > 0) p.push(`grosería en ${NOMBRE[campo]}: ${[...new Set(malas)].join(', ')}`);
  }
  return p;
}
const NOMBRE = { en: 'la frase en inglés', es: 'la traducción', explicacion: 'la explicación' };

/** Por qué no entra una frase nueva; vacío si entra. `catalogo`: clave → id de las del APK. */
export function problemasDe(f, { catalogo, estado }) {
  const p = problemasDeTexto({ en: f.en, es: f.es, explicacion: f.explicacion });
  if (!usuarioValido(f.usuario)) p.push('el usuario debe ser su @usuario, sin espacios (nunca un nombre real)');
  else if (groseriasEn(f.usuario.replace(/[@_.\d-]+/g, ' ')).length > 0) p.push('grosería en el usuario');
  if (![1, 2, 3].includes(f.nivel)) p.push('el nivel debe ser 1, 2 o 3');
  if (!fechaReal(f.fecha)) p.push('la fecha debe ser AAAA-MM-DD');
  const clave = claveDe(f.en);
  if (clave && catalogo.has(clave)) p.push(`ya está en Wero (frase ${catalogo.get(clave)})`);
  if (estado.retiradas[huella(f.en)]) p.push('se retiró antes: no vuelve a entrar');
  if (!f.revisada) p.push('falta «si» en la columna revisada (que no sea de canción, película o famoso, ni de un tema especializado)');
  return p;
}

/**
 * Parte la lista en aceptadas (con su id, que ya no cambia), rechazadas (con su porqué) y las que ya se publicaron.
 * Devuelve el estado nuevo; no toca el que recibe.
 */
export function revisarLista(filas, estado, catalogo) {
  // Por id: una frase publicada con el inglés corregido sigue en la lista como la escribieron.
  const publicadas = new Set(estado.frases.map((f) => f.id));
  const ids = { ...estado.ids };
  let siguienteId = estado.siguienteId;
  const vistas = new Set();
  const res = { aceptadas: [], rechazadas: [], yaPublicadas: 0 };
  for (const [i, fila] of filas.entries()) {
    const f = aFrase(fila);
    const clave = claveDe(f.en);
    if (publicadas.has(ids[clave])) { res.yaPublicadas++; continue; }
    const porque = problemasDe(f, { catalogo, estado });
    if (vistas.has(clave)) porque.push('está repetida en la lista');
    vistas.add(clave);
    if (porque.length > 0) { res.rechazadas.push({ renglon: i + 2, en: f.en, porque }); continue; }
    ids[clave] ??= siguienteId++;
    const { revisada: _, ...frase } = f;
    res.aceptadas.push({ id: ids[clave], ...frase });
  }
  return { ...res, estado: { ...estado, ids, siguienteId } };
}

/** Las rutas de una frase: salen de su contenido, así un archivo nunca cambia conservando su nombre. */
export const rutasDeAudio = (f) => ({
  audio_en: `aud/com/${f.id}_${marca(f.en)}_en.mp3`,
  audio_es: `aud/com/${f.id}_${marca(f.es)}_es.mp3`,
});
export const rutaImagen = (id, bytes) => `img/com/${id}_${marca(bytes)}.webp`;

/** Lo que Polly tiene que generar para este estado, con los mismos grupos (y voces) que el catálogo. */
export function filasDeAudio(estado) {
  const fila = (archivo, grupo, id, texto) => ({ archivo, tipo: 'audio', grupo, recurso: String(id), texto });
  return [
    ...estado.frases.flatMap((f) => [fila(f.audio_en, 'Catálogo EN', f.id, f.en), fila(f.audio_es, 'Catálogo ES', f.id, f.es)]),
    ...Object.entries(estado.correcciones).filter(([, c]) => c.audio_es).map(([id, c]) => fila(c.audio_es, 'Catálogo ES', id, c.spanish_main)),
  ];
}

/** Todos los medios que nombra el paquete (con el audio lento). */
export const mediosDe = (estado) => [
  ...filasDeAudio(estado).flatMap((f) => (f.grupo === 'Catálogo EN' ? [f.archivo, rutaLenta(f.archivo)] : [f.archivo])),
  ...estado.frases.flatMap((f) => f.imagen ?? []),
];

/** El texto de frases.json; truena si la app no lo aceptaría. */
export function textoDelPaquete(estado, version, pendientes) {
  const paquete = {
    version, porDia: estado.porDia, pendientes,
    frases: estado.frases,
    correcciones: Object.entries(estado.correcciones).map(([id, campos]) => ({ id: Number(id), campos })),
  };
  const texto = JSON.stringify(paquete);
  if (!leerPaquete(JSON.parse(texto), version)) throw new Error('la app no aceptaría este paquete: revisa las frases y las correcciones');
  return texto;
}

/** Corrige un campo. Las de la comunidad cambian su propio texto; las del catálogo, por el mismo canal. */
export function corregir(estado, id, campo, texto) {
  const interno = { traduccion: 'es', explicacion: 'explicacion', ingles: 'en' }[campo];
  if (!interno) throw new Error('solo se corrige: traduccion, explicacion o ingles');
  const malos = problemasDeTexto({ [interno]: texto });
  if (malos.length > 0) throw new Error(malos.join('; '));
  if (id >= ID_COMUNIDAD) {
    if (!estado.frases.some((f) => f.id === id)) throw new Error(`no hay una frase publicada con el número ${id}`);
    return { ...estado, frases: estado.frases.map((f) => (f.id === id ? conAudio({ ...f, [interno]: texto }) : f)) };
  }
  if (interno === 'en') throw new Error('el inglés de una frase del catálogo no se corrige por aquí: necesita APK nuevo');
  const campos = interno === 'explicacion'
    ? { note: texto }
    : { spanish: texto, spanish_main: texto, es_neutro: texto, audio_es: rutasDeAudio({ id, en: '', es: texto }).audio_es };
  return { ...estado, correcciones: { ...estado.correcciones, [id]: { ...estado.correcciones[id], ...campos } } };
}

export const conAudio = (f) => ({ ...f, ...rutasDeAudio(f) });

/** La saca del paquete y de las pendientes. De ella solo queda su huella, para que no vuelva a entrar. */
export function quitar(estado, id) {
  const f = estado.frases.find((x) => x.id === id);
  if (!f) throw new Error(`no hay una frase publicada con el número ${id}`);
  const suyas = [claveDe(f.en), ...Object.keys(estado.ids).filter((k) => estado.ids[k] === id)];
  return {
    ...estado,
    ids: Object.fromEntries(Object.entries(estado.ids).filter(([, x]) => x !== id)),
    frases: estado.frases.filter((x) => x.id !== id),
    retiradas: { ...estado.retiradas, ...Object.fromEntries(suyas.map((k) => [huella(k), id])) },
  };
}

export function quitarCredito(estado, id) {
  if (!estado.frases.some((f) => f.id === id)) throw new Error(`no hay una frase publicada con el número ${id}`);
  return { ...estado, frases: estado.frases.map((f) => (f.id === id ? { ...f, usuario: null } : f)) };
}
