/**
 * Falla si un componente de src/ se sale del sistema de diseño (src/theme/ y src/shared/ui/).
 *
 *   npm run check:diseno
 *
 * Reglas (cada hallazgo sale como archivo:línea, regla, lo encontrado y el token que va):
 *  - DIS-COLOR   color escrito a mano (#hex, rgb(), rgba()) fuera de src/theme/
 *  - DIS-LETRA   fontSize literal fuera de la escala font.size
 *  - DIS-ESPACIO margin/padding/gap literal que no es múltiplo de la unidad base (space.xs)
 *  - DIS-RADIO   borderRadius literal (distinto de 0) en vez de un token radius.*
 *  - DIS-VIDRIO  superficie de tarjeta opaca (surface/surfaceSolida + radio + padding) en un archivo sin Card ni vidrio
 *               (Vidrio/Desenfoque de @/shared/ui/Vidrio: desenfoque en iOS, superficie opaca en Android)
 *  - DIS-TOQUE   Pressable/Presionable/Touchable con width o height menor a 44 y sin hitSlop
 *  - DIS-REUSO   componente que reimplementa algo de src/shared/ui (mismo nombre, o la primitiva que ya envuelve)
 *
 * Los valores de las escalas se leen de src/theme/tokens.ts: el check sigue al tema.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');
const TEMA = path.join(SRC, 'theme');
const UI = path.join(SRC, 'shared', 'ui');
const TOQUE_MIN = 44;

/**
 * DIS-ESPACIO revisados: valores fuera de la rejilla que se quedan a propósito. Cada uno con su archivo, el texto exacto,
 * cuántas veces aparece y por qué. Una excepción que ya no aparece en su archivo también es un hallazgo.
 */
const ESPACIO_REVISADO = {
  'src/features/aventura/components/TarjetaEscenario.tsx': [
    ['paddingVertical: 2', 1, 'corrección óptica: la píldora de estado no crece 4 px de alto'],
  ],
  'src/shared/ui/Header.tsx': [
    ['marginBottom: 2', 1, 'corrección óptica: la etiqueta chica queda pegada a su título'],
  ],
};

const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');

/** Quita comentarios sin tocar cadenas ni el número de líneas (misma lógica que check-color.mjs). */
function sinComentarios(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      out += src.slice(i, j + 1);
      i = j + 1;
    } else if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '/' && n === '*') {
      const fin = src.indexOf('*/', i + 2);
      const bloque = src.slice(i, fin < 0 ? src.length : fin + 2);
      out += bloque.replace(/[^\n]/g, '');
      i += bloque.length;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/* ---------- tokens ---------- */

function objetoNumerico(fuente, inicio) {
  const desde = fuente.indexOf(inicio);
  if (desde < 0) throw new Error(`no encuentro «${inicio}» en src/theme/tokens.ts`);
  const cuerpo = fuente.slice(desde, fuente.indexOf('}', desde));
  return Object.fromEntries([...cuerpo.matchAll(/(\w+):\s*(\d+(?:\.\d+)?)/g)].map(([, k, v]) => [k, Number(v)]));
}

function leerTokens(fuente) {
  const space = objetoNumerico(fuente, 'export const space = {');
  return {
    space,
    unidad: space.xs,
    // Lo que se sugiere: solo los pasos de la rejilla (space.filo es la línea de luz, no un espaciado).
    rejilla: Object.fromEntries(Object.entries(space).filter(([, v]) => v % space.xs === 0)),
    radius: objetoNumerico(fuente, 'export const radius = {'),
    letra: objetoNumerico(fuente, 'size: {'),
    iconoVisual: objetoNumerico(fuente, 'export const iconoVisual = {'),
    iconoRedondo: objetoNumerico(fuente, 'export const iconoRedondo = {'),
    layout: objetoNumerico(fuente, 'export const layout = {'),
  };
}

const masCercano = (escala, prefijo, v) => {
  const [k, val] = Object.entries(escala).sort((a, b) => Math.abs(a[1] - v) - Math.abs(b[1] - v))[0];
  return `${prefijo}.${k} (${val})`;
};

/* ---------- reglas por línea ---------- */

const COLOR = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?!\w)|\brgba?\s*\(/;
const LETRA = /\bfontSize:\s*(-?\d+(?:\.\d+)?)\b/g;
const ESPACIO = /\b(?:margin|padding)(?:Top|Bottom|Left|Right|Horizontal|Vertical|Start|End)?:\s*(-?\d+(?:\.\d+)?)\b|\b(?:gap|rowGap|columnGap):\s*(-?\d+(?:\.\d+)?)\b/g;
const RADIO = /\bborder(?:TopLeft|TopRight|BottomLeft|BottomRight|TopStart|TopEnd|BottomStart|BottomEnd)?Radius:\s*(\d+(?:\.\d+)?)\b/g;

function reglasDeLinea(l, t) {
  const out = [];
  if (COLOR.test(l)) out.push(['DIS-COLOR', l.match(COLOR)[0], 'color.* de src/theme/paleta.ts (o un derivado de tokens.ts)']);
  for (const m of l.matchAll(LETRA)) {
    const v = Number(m[1]);
    if (!Object.values(t.letra).includes(v)) out.push(['DIS-LETRA', `fontSize: ${v}`, masCercano(t.letra, 'font.size', v)]);
  }
  for (const m of l.matchAll(ESPACIO)) {
    const v = Number(m[1] ?? m[2]);
    if (v % t.unidad !== 0) out.push(['DIS-ESPACIO', m[0], `múltiplo de ${t.unidad}: ${masCercano(t.rejilla, 'space', Math.abs(v))}`]);
  }
  for (const m of l.matchAll(RADIO)) {
    const v = Number(m[1]);
    if (v !== 0) out.push(['DIS-RADIO', m[0], masCercano(t.radius, 'radius', v)]);
  }
  return out;
}

/* ---------- estilos (bloques sin anidar) ---------- */

function bloquesDeEstilo(src) {
  const bloques = new Map();
  for (const m of src.matchAll(/(\w+):\s*\{([^{}]*)\}/g)) {
    bloques.set(m[1], { cuerpo: m[2], linea: src.slice(0, m.index).split('\n').length });
  }
  return bloques;
}

function dimension(cuerpo, prop, t) {
  const m = cuerpo.match(new RegExp(`(?<![\\w])${prop}:\\s*([\\w.]+)`));
  if (!m) return null;
  if (/^\d+(\.\d+)?$/.test(m[1])) return Number(m[1]);
  const [grupo, clave] = m[1].split('.');
  return t[grupo]?.[clave] ?? null;
}

const TOCABLE = /<(Pressable|Presionable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback)\b/g;

/** La etiqueta de apertura completa, saltando las llaves de sus props (las flechas `=>` no la cierran). */
function etiquetaDesde(src, i) {
  let prof = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === '{') prof++;
    else if (c === '}') prof--;
    else if (c === '>' && prof === 0 && src[j - 1] !== '=') return src.slice(i, j + 1);
  }
  return src.slice(i);
}

// ponytail: solo ve estilos `styles.X` del mismo archivo con width/height explícitos; un tamaño que sale de padding o de props no se mide.
function toquesChicos(src, bloques, t) {
  const out = [];
  for (const m of src.matchAll(TOCABLE)) {
    const etiqueta = etiquetaDesde(src, m.index);
    if (/\bhitSlop\b/.test(etiqueta)) continue;
    for (const [, nombre] of etiqueta.matchAll(/\bstyles\.(\w+)/g)) {
      const b = bloques.get(nombre);
      if (!b) continue;
      const alto = Math.max(dimension(b.cuerpo, 'height', t) ?? 0, dimension(b.cuerpo, 'minHeight', t) ?? 0);
      const ancho = Math.max(dimension(b.cuerpo, 'width', t) ?? 0, dimension(b.cuerpo, 'minWidth', t) ?? 0);
      if ((alto > 0 && alto < TOQUE_MIN) || (ancho > 0 && ancho < TOQUE_MIN)) {
        const linea = src.slice(0, m.index).split('\n').length;
        out.push([linea, 'DIS-TOQUE', `<${m[1]}> styles.${nombre} ${ancho || '?'}×${alto || '?'}`, `${TOQUE_MIN}+ (layout.tapMin ${t.layout.tapMin}, iconoRedondo.*) o hitSlop`]);
        break;
      }
    }
  }
  return out;
}

const SUPERFICIE = /backgroundColor:\s*color\.(surface|surfaceSolida)\b/;

function superficiesSinVidrio(src, bloques) {
  if (/<(Vidrio|Desenfoque|Card)\b/.test(src)) return [];
  const out = [];
  for (const [nombre, b] of bloques) {
    if (SUPERFICIE.test(b.cuerpo) && /\bborderRadius:/.test(b.cuerpo) && /\bpadding\w*:/.test(b.cuerpo)) {
      out.push([b.linea, 'DIS-VIDRIO', `styles.${nombre}: ${b.cuerpo.match(SUPERFICIE)[0]} sin vidrio`, '<Card> de @/shared/ui (o <Vidrio>/<Desenfoque> si arma su propia superficie)']);
    }
  }
  return out;
}

/* ---------- reuso de src/shared/ui ---------- */

/** La primitiva de React Native que ya envuelve un componente de src/shared/ui. */
const PRIMITIVAS = {
  TextInput: 'Input',
  ActivityIndicator: 'Carga / Skeleton',
  TouchableOpacity: 'Presionable',
  TouchableHighlight: 'Presionable',
  TouchableWithoutFeedback: 'Presionable',
  Pressable: 'Presionable',
};

function exportsDeUi(indice) {
  const nombres = new Set();
  for (const m of indice.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const p of m[1].split(',')) {
      const n = p.trim().replace(/^type\s+/, '');
      if (/^[A-Z][A-Za-z]+$/.test(n)) nombres.add(n);
    }
  }
  return nombres;
}

function reimplementaciones(src, ui) {
  const out = [];
  src.split('\n').forEach((l, i) => {
    const def = l.match(/^\s*(?:export\s+)?(?:function\s+([A-Z]\w*)\s*[(<]|const\s+([A-Z]\w*)\s*[:=])/);
    const nombre = def && (def[1] ?? def[2]);
    if (nombre && ui.has(nombre)) out.push([i + 1, 'DIS-REUSO', `define su propio ${nombre}`, `${nombre} de @/shared/ui`]);
    for (const [prim, uiNombre] of Object.entries(PRIMITIVAS)) {
      if (new RegExp(`<${prim}\\b`).test(l)) out.push([i + 1, 'DIS-REUSO', `<${prim}> directo`, `${uiNombre} de @/shared/ui`]);
    }
  });
  return out;
}

/* ---------- recorrido ---------- */

function archivos(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (p !== TEMA && !e.name.startsWith('__')) archivos(p, out);
    } else if (/\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name)) out.push(p);
  }
  return out;
}

function revisar(fuente, { t, ui, enUi }) {
  const src = sinComentarios(fuente);
  const bloques = bloquesDeEstilo(src);
  const hallazgos = [];
  src.split('\n').forEach((l, i) => {
    for (const [regla, que, token] of reglasDeLinea(l, t)) hallazgos.push([i + 1, regla, que, token]);
  });
  hallazgos.push(...toquesChicos(src, bloques, t), ...superficiesSinVidrio(src, bloques));
  if (!enUi) hallazgos.push(...reimplementaciones(src, ui));
  return hallazgos.sort((a, b) => a[0] - b[0]);
}

const t = leerTokens(fs.readFileSync(path.join(TEMA, 'tokens.ts'), 'utf8'));
const ui = exportsDeUi(fs.readFileSync(path.join(UI, 'index.ts'), 'utf8'));
const lista = archivos(SRC);
const porRegla = {};
const salida = [];
function sinRevisados(archivo, hallazgos) {
  const revisados = ESPACIO_REVISADO[archivo] ?? [];
  const vistos = new Map(revisados.map(([texto]) => [texto, 0]));
  const quedan = hallazgos.filter(([, regla, que]) => {
    const texto = que.trim();
    if (regla !== 'DIS-ESPACIO' || !vistos.has(texto)) return true;
    vistos.set(texto, vistos.get(texto) + 1);
    return false;
  });
  for (const [texto, veces, razon] of revisados) {
    const n = vistos.get(texto);
    if (n !== veces) quedan.push([1, 'DIS-ESPACIO', `${texto} aparece ${n} vez/veces, revisado ${veces} (${razon})`, 'actualiza ESPACIO_REVISADO']);
  }
  return quedan;
}

for (const archivo of Object.keys(ESPACIO_REVISADO)) {
  if (!fs.existsSync(path.join(ROOT, archivo))) throw new Error(`ESPACIO_REVISADO: no existe ${archivo}`);
}

for (const f of lista) {
  const hallazgos = revisar(fs.readFileSync(f, 'utf8'), { t, ui, enUi: f.startsWith(UI) });
  for (const [linea, regla, que, token] of sinRevisados(rel(f), hallazgos)) {
    porRegla[regla] = (porRegla[regla] ?? 0) + 1;
    salida.push(`  ${rel(f)}:${linea}  ${regla}  ${que.trim().slice(0, 70)}  →  ${token}`);
  }
}
for (const s of salida) console.log(s);
console.log(`\narchivos revisados: ${lista.length}`);
console.log(`hallazgos: ${salida.length}`);
for (const [regla, n] of Object.entries(porRegla).sort()) console.log(`  ${regla.padEnd(12)} ${n}`);
if (salida.length) process.exit(1);
console.log('check:diseno ok');
