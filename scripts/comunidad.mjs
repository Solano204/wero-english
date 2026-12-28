#!/usr/bin/env node
/**
 * Frases de la comunidad: de la lista de Javier al paquete que baja la app. Guía: COMUNIDAD-GUIA.md.
 *
 *   npm run comunidad -- revisar                          valida la lista y dice el número de cada frase
 *   npm run comunidad -- publicar [--sin-audio] [--por-dia 2]   audio, imágenes y paquete; imprime cómo subirlo
 *   npm run comunidad -- corregir <número> traduccion|explicacion|ingles "texto nuevo"
 *   npm run comunidad -- quitar <número>
 *   npm run comunidad -- quitar-credito <número>
 *
 * Nunca sube ni borra nada en R2: solo escribe los comandos. Todo vive en comunidad/ (fuera de Git):
 * frases.csv (o frases.json), imagenes/<número>.png, estado.json, audio/ y salida/ (copia exacta del bucket).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ESTADO_VACIO, claveDe, conAudio, corregir, filasDeAudio, leerCsv, mediosDe, quitar, quitarCredito, revisarLista, rutaImagen, sha256, textoDe, textoDelPaquete } from './lib/comunidad.mjs';
import { ROOT, importarTs } from './lib/importarTs.mjs';

const { rutaRemota } = await importarTs('src/config/medios.ts');
const { RUTA_MANIFEST, rutaPaquete } = await importarTs('src/domain/comunidad.ts');

const DIR = path.resolve(process.env.COMUNIDAD_DIR ?? path.join(ROOT, 'comunidad'));
const en = (...p) => path.join(DIR, ...p);
const SALIDA = en('salida');
const BANDERAS = '--checksum --s3-no-check-bucket';
const DEL_BUCKET = /^(comunidad\/v\d+\/frases\.json|aud\/v\d+\/com\/[^/]+\.mp3|img\/com\/[^/]+\.webp)$/;

function escribir(archivo, dato) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, dato);
}

function leerEstado() {
  if (fs.existsSync(en('estado.json'))) return { ...ESTADO_VACIO, ...JSON.parse(fs.readFileSync(en('estado.json'), 'utf8')) };
  // Sin él se repetirían números que los teléfonos ya conocen.
  if (fs.existsSync(SALIDA)) throw new Error('falta comunidad/estado.json pero ya hay paquetes armados: recupéralo de tu copia antes de seguir');
  return ESTADO_VACIO;
}
const guardarEstado = (e) => escribir(en('estado.json'), `${JSON.stringify(e, null, 1)}\n`);

function leerLista() {
  if (fs.existsSync(en('frases.csv'))) return leerCsv(textoDe(fs.readFileSync(en('frases.csv'))));
  if (fs.existsSync(en('frases.json'))) return JSON.parse(textoDe(fs.readFileSync(en('frases.json'))));
  throw new Error(`no encontré la lista: ponla en ${en('frases.csv')} (columnas: ingles, traduccion, explicacion, usuario, nivel, fecha, revisada)`);
}

function catalogoDelApk() {
  const { entries } = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/catalogo.json'), 'utf8'));
  return { entradas: new Map(entries.map((e) => [e.id, e])), claves: new Map(entries.map((e) => [claveDe(e.phrase), e.id])) };
}

const imagenDe = (id) => ['png', 'jpg', 'jpeg', 'webp'].map((x) => en('imagenes', `${id}.${x}`)).find((p) => fs.existsSync(p));

function decir({ aceptadas, rechazadas, yaPublicadas }) {
  console.log(`\nNuevas: ${aceptadas.length}`);
  for (const f of aceptadas) console.log(`  ${f.id}  ${f.en}  (${f.usuario})${imagenDe(f.id) ? '' : '  · sin imagen: sale la ilustración de Wero'}`);
  console.log(`Rechazadas: ${rechazadas.length}`);
  for (const r of rechazadas) console.log(`  renglón ${r.renglon}  ${r.en || '(vacía)'}\n      ${r.porque.join('\n      ')}`);
  if (yaPublicadas > 0) console.log(`Ya publicadas antes: ${yaPublicadas}`);
}

function revisar() {
  const r = revisarLista(leerLista(), leerEstado(), catalogoDelApk().claves);
  guardarEstado(r.estado);
  decir(r);
  if (r.aceptadas.length > 0) console.log(`\nImágenes (opcional): guárdalas en ${en('imagenes')} con el número de la frase, por ejemplo ${r.aceptadas[0].id}.png`);
  return r;
}

/** La imagen de la frase a 640x640 webp, como las del catálogo. Sin archivo nuevo se queda la que ya tenía. */
function ponerImagen(f) {
  const origen = imagenDe(f.id);
  if (!origen) return f;
  const ruta = rutaImagen(f.id, fs.readFileSync(origen));
  const destino = path.join(SALIDA, rutaRemota(ruta));
  if (!fs.existsSync(destino)) {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', origen, '-frames:v', '1', '-vf', 'scale=640:640:force_original_aspect_ratio=increase,crop=640:640', '-c:v', 'libwebp', '-quality', '80', destino], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`no se pudo convertir ${origen}: ${r.stderr || r.error?.message}`);
  }
  return { ...f, imagen: ruta };
}

/** Pide a Polly lo que falte, con el script y las voces de siempre. Devuelve los audios que no quedaron. */
function generarAudio(estado) {
  const lista = en('audios.json');
  escribir(lista, JSON.stringify(filasDeAudio(estado), null, 1));
  const faltan = () => mediosDe(estado).filter((r) => r.startsWith('aud/') && !fs.existsSync(en('audio', r)));
  if (faltan().length > 0 && !process.env.COMUNIDAD_SIN_POLLY) {
    console.log(`\nGenerando ${faltan().length} audios…`);
    spawnSync(process.execPath, [path.join(ROOT, 'scripts/polly.mjs'), '--todo'], { stdio: 'inherit', env: { ...process.env, POLLY_MANIFIESTO: lista, POLLY_SALIDA: DIR_AUDIO } });
  }
  return faltan();
}
const DIR_AUDIO = en('audio');

/** Deja en salida/ solo lo que el paquete usa: `rclone copy` volvería a subir lo retirado. */
function limpiarSalida(vigentes) {
  for (const e of fs.readdirSync(SALIDA, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const archivo = path.join(e.parentPath, e.name);
    if (!vigentes.has(path.relative(SALIDA, archivo).split(path.sep).join('/'))) fs.unlinkSync(archivo);
  }
}

const enWsl = (p) => p.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll('\\', '/');

function decirComoSubir(version, porBorrar) {
  const rclone = 'wsl -u root -- rclone';
  console.log(`\nPaquete v${version} listo en ${SALIDA}. Para publicarlo, en este orden (el 501 de rclone es ruido: manda el check):`);
  console.log(`\n1) ${rclone} copy "${enWsl(SALIDA)}" r2:wero-medios --exclude "${RUTA_MANIFEST}" ${BANDERAS}`);
  console.log(`2) ${rclone} check "${enWsl(SALIDA)}" r2:wero-medios --one-way --exclude "${RUTA_MANIFEST}" ${BANDERAS}      (debe decir 0 differences)`);
  console.log(`3) ${rclone} copyto "${enWsl(path.join(SALIDA, RUTA_MANIFEST))}" "r2:wero-medios/${RUTA_MANIFEST}" ${BANDERAS}      (el manifest, siempre al final)`);
  if (porBorrar.length > 0) {
    escribir(en('por-borrar.txt'), `${porBorrar.join('\n')}\n`);
    console.log(`4) ${rclone} delete r2:wero-medios --files-from "${enWsl(en('por-borrar.txt'))}" --s3-no-check-bucket      (borra lo retirado: ${porBorrar.length} archivos; revisa la lista antes)`);
  }
}

function publicar(args) {
  const { aceptadas, estado: revisado } = revisar();
  const anterior = leerEstado();
  const iDia = args.indexOf('--por-dia');
  const estado = {
    ...revisado,
    porDia: iDia >= 0 ? Number(args[iDia + 1]) : revisado.porDia,
    frases: [...revisado.frases, ...aceptadas.map((f) => ({ ...conAudio(f), imagen: null }))].map(ponerImagen),
  };
  const pendientes = generarAudio(estado);
  if (pendientes.length > 0 && !args.includes('--sin-audio')) {
    console.error(`\nFaltan ${pendientes.length} audios (¿credenciales de AWS?). No se armó el paquete.`);
    console.error('Cuando las tengas, repite: npm run comunidad -- publicar');
    console.error('O publica ya, con la voz del teléfono mientras tanto: npm run comunidad -- publicar --sin-audio');
    process.exitCode = 1;
    return;
  }
  const contenido = sha256(textoDelPaquete(estado, 1, pendientes));
  if (contenido === anterior.contenido) {
    console.log('\nNada cambió desde el último paquete.');
    decirComoSubir(anterior.version, anterior.porBorrar);
    return;
  }

  const version = anterior.version + 1;
  const texto = textoDelPaquete(estado, version, pendientes);
  const medios = mediosDe(estado).filter((r) => !pendientes.includes(r));
  for (const r of medios.filter((x) => x.startsWith('aud/'))) {
    const destino = path.join(SALIDA, rutaRemota(r));
    if (!fs.existsSync(destino)) escribir(destino, fs.readFileSync(path.join(DIR_AUDIO, r)));
  }
  escribir(path.join(SALIDA, rutaPaquete(version)), texto);
  escribir(path.join(SALIDA, RUTA_MANIFEST), JSON.stringify({ version, sha256: sha256(texto) }));
  const vigentes = new Set([...medios.map(rutaRemota), rutaPaquete(version), RUTA_MANIFEST]);
  limpiarSalida(vigentes);

  // Lo que llevó el último paquete, no lo que dice el estado: ahí una frase recién quitada ya no aparece.
  const viejos = [...anterior.porBorrar, ...anterior.medios, ...(anterior.version > 0 ? [rutaPaquete(anterior.version)] : [])];
  const porBorrar = [...new Set(viejos)].filter((r) => !vigentes.has(r) && DEL_BUCKET.test(r));
  guardarEstado({ ...estado, version, contenido, medios: medios.map(rutaRemota), porBorrar });
  decirComoSubir(version, porBorrar);
}

function cambiar(hacer) {
  guardarEstado(hacer(leerEstado()));
  console.log('Anotado. Falta publicarlo: npm run comunidad -- publicar');
}

const [orden, ...args] = process.argv.slice(2);
const id = Number(args[0]);
try {
  if (['corregir', 'quitar', 'quitar-credito'].includes(orden) && !(Number.isInteger(id) && id > 0)) throw new Error('falta el número de la frase');
  if (orden === 'revisar') revisar();
  else if (orden === 'publicar') publicar(args);
  else if (orden === 'corregir') {
    const texto = args.slice(2).join(' ').trim();
    if (id < 1_000_000 && !catalogoDelApk().entradas.has(id)) throw new Error(`no hay una frase ${args[0]} en Wero`);
    cambiar((e) => corregir(e, id, args[1], texto));
  } else if (orden === 'quitar') cambiar((e) => quitar(e, id));
  else if (orden === 'quitar-credito') cambiar((e) => quitarCredito(e, id));
  else throw new Error('uso: npm run comunidad -- revisar | publicar | corregir | quitar | quitar-credito (ver COMUNIDAD-GUIA.md)');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
