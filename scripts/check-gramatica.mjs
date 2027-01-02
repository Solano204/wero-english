/**
 * Prueba Gramática sobre los temas reales:
 *
 *   npm run check:gramatica
 *
 *  - los datos: versión 3, ids únicos, cada tema en un bloque que existe, todos v3, cada bloque ordenado por nivel,
 *    el audio como ruta guardada de su propio tema y el campo `gratis` (los 3 más fáciles de cada bloque);
 *  - el parser de fórmulas (renglones por «·», fichas por «+», negritas de los datos);
 *  - el diff de los errores (por palabra y por letra), cuántos se transforman y cuántos van con un fundido;
 *  - los ejercicios: huecos contra respuestas y la calificación (sin mayúsculas ni espacios de más, hueco por hueco);
 *  - la pantalla: orden de secciones, «Mis notas» al final, negritas con el helper compartido, audio en usos y ejemplos (siguiendo sus componentes), y el muro
 *    lee `gratis` en vez de contar posiciones.
 *
 * diff.ts y gramatica.ts no importan nada: se transpilan en memoria con typescript, sin jest.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fuenteDePantalla } from './lib/pantallas.mjs';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');
// Una pantalla se lee con lo que es suyo (su hook y su logic): la lógica de las pantallas delgadas vive ahí.
const leer = (rel) =>
  /\/screens\/\w+Screen\.tsx$/.test(rel) ? fuenteDePantalla(path.join(ROOT, rel), ROOT) : fs.readFileSync(path.join(ROOT, rel), 'utf8');
const cargar = async (rel) => {
  const js = ts.transpileModule(leer(rel), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const { diffFrase, numerarCambios, MIN_COMPARTIDAS, MAX_TRAMOS } = await cargar('src/domain/diffFrase.ts');
const G = await cargar('src/domain/gramatica.ts');
const { partirFormula, segmentos, nivelMaximo } = G;
const datos = JSON.parse(leer('assets/data/gramatica.json'));
const temas = datos.temas;
const errores = temas.flatMap((t) => t.errores.map((e) => ({ id: t.id, ...e })));

let total = 0;
const prueba = (nombre, fn) => {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
};

const clave = (p) =>
  p
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .replace(/[^\p{L}\p{N}']/gu, '');
const palabras = (f) => f.split(/\s+/).filter(Boolean);

/* ---------- fórmulas ---------- */

const unir = (f) =>
  f.renglones
    .map((r) => r.map((ficha) => ficha.map((s) => (s.fuerte ? `**${s.texto}**` : s.texto)).join('')).join(' + '))
    .join(' · ');
const normal = (s) => s.replace(/\s*\+\s*/g, ' + ').replace(/\s*·\s*/g, ' · ').replace(/\s+/g, ' ').trim();

prueba('fórmulas: renglones por «·», fichas por «+», y un «+» dentro de una negrita no separa', () => {
  const f = partirFormula('I / you + verbo · he / she / it + verbo **-s**');
  assert.equal(f.tipo, 'fichas');
  assert.equal(f.renglones.length, 2);
  assert.deepEqual(f.renglones[0].map((ficha) => ficha.map((s) => s.texto).join('')), ['I / you', 'verbo']);
  assert.deepEqual(f.renglones[1][1], [
    { texto: 'verbo ', fuerte: false },
    { texto: '-s', fuerte: true },
  ]);
  assert.equal(partirFormula('a + **b + c** + d').renglones[0].length, 3);
  assert.equal(partirFormula('had + participio').renglones.length, 1);
  assert.deepEqual(partirFormula('opinión → tamaño → edad'), {
    tipo: 'texto',
    segmentos: [{ texto: 'opinión → tamaño → edad', fuerte: false }],
  });
  assert.deepEqual(segmentos('verbo **-ing**'), [
    { texto: 'verbo ', fuerte: false },
    { texto: '-ing', fuerte: true },
  ]);
});

prueba('fórmulas: todas se parten sin perder nada y las que no tienen «·» ni «+» quedan como texto', () => {
  let conPunto = 0;
  let conMas = 0;
  let texto = 0;
  let resaltadas = 0;
  for (const t of temas) {
    const f = partirFormula(t.formula);
    if (t.formula.includes('·')) conPunto++;
    if (t.formula.includes('+')) conMas++;
    if (f.tipo === 'texto') {
      texto++;
      assert.ok(!t.formula.includes('·') && !t.formula.includes('+'), `${t.id}: tiene separador y quedó como texto`);
      assert.equal(f.segmentos.map((s) => (s.fuerte ? `**${s.texto}**` : s.texto)).join(''), t.formula);
      continue;
    }
    assert.ok(f.renglones.length >= 1, `${t.id}: sin renglones`);
    assert.equal(f.renglones.length, t.formula.split('·').length, `${t.id}: renglones ≠ alternativas`);
    for (const r of f.renglones) {
      assert.ok(r.length >= 1, `${t.id}: renglón vacío`);
      for (const ficha of r) assert.ok(ficha.length >= 1 && ficha.every((s) => s.texto.trim() !== ''), `${t.id}: ficha vacía`);
    }
    assert.equal(normal(unir(f)), normal(t.formula), `${t.id}: no se reconstruye`);
    const pares = (t.formula.match(/\*\*/g) ?? []).length / 2;
    const fuertes = f.renglones.flat().flat().filter((s) => s.fuerte).length;
    assert.equal(fuertes, pares, `${t.id}: negritas`);
    if (fuertes > 0) resaltadas++;
  }
  assert.equal(texto, temas.filter((t) => !t.formula.includes('·') && !t.formula.includes('+')).length);
  console.log(`      ${conPunto} con «·», ${conMas} con «+», ${texto} como texto, ${resaltadas} con partes resaltadas`);
});

prueba('niveles: de 1 a 5 (el medidor tiene 5 barras)', () => {
  for (const t of temas) assert.ok(Number.isInteger(t.nivel) && t.nivel >= 1 && t.nivel <= 5, `${t.id}: nivel ${t.nivel}`);
  assert.equal(nivelMaximo(temas), 5);
  assert.equal(nivelMaximo([]), 1);
});

/* ---------- diff ---------- */

const reconstruye = (d, sinTipo) =>
  d.piezas
    .filter((p) => p.tipo !== sinTipo)
    .map((p) => (p.tipo === 'letras' ? p.partes.filter((x) => x.tipo !== sinTipo).map((x) => x.texto).join('') : p.texto))
    .join(' ');

prueba('diff: una letra que entra («He work» y «He works») y una palabra por otra («is» y «are»)', () => {
  const a = diffFrase('He work in a bank.', 'He works in a bank.');
  assert.deepEqual(a.piezas.map((p) => p.tipo), ['igual', 'letras', 'igual', 'igual', 'igual']);
  assert.deepEqual(a.piezas[1].partes, [
    { texto: 'work', tipo: 'igual' },
    { texto: 's', tipo: 'entra' },
  ]);
  assert.ok(a.claro && a.tramos === 1);

  const b = diffFrase('There is three options.', 'There are three options.');
  assert.deepEqual(b.piezas.map((p) => p.tipo), ['igual', 'sale', 'entra', 'igual', 'igual']);
  assert.ok(b.claro);

  const c = diffFrase('I have seen her yesterday.', 'I saw her yesterday.');
  assert.deepEqual(c.piezas.map((p) => `${p.tipo}:${p.texto ?? ''}`), ['igual:I', 'sale:have', 'sale:seen', 'entra:saw', 'igual:her', 'igual:yesterday.']);
  assert.ok(c.claro);

  const d = diffFrase('I am work right now.', 'I am working right now.');
  assert.deepEqual(d.piezas[2].partes, [
    { texto: 'work', tipo: 'igual' },
    { texto: 'ing', tipo: 'entra' },
  ]);
});

prueba('diff: si se parecen poco, no es claro (van con un fundido); iguales no cambian nada', () => {
  const lejos = diffFrase('I am waiting since one hour.', "I've been waiting for an hour.");
  assert.equal(lejos.claro, false);
  assert.ok(lejos.compartidas < MIN_COMPARTIDAS);
  const igual = diffFrase('See you later.', 'See you later.');
  assert.equal(igual.tramos, 0);
  assert.equal(igual.compartidas, 1);
  assert.ok(igual.claro);
  assert.deepEqual(diffFrase('', '').piezas, []);
});

prueba('diff: en los errores reales de todos los temas la incorrecta y la correcta se reconstruyen palabra por palabra', () => {
  let claros = 0;
  let conLetras = 0;
  let conPalabras = 0;
  let fundidos = 0;
  for (const t of errores) {
    const { mal, bien } = t;
    const d = diffFrase(mal, bien);
    assert.deepEqual(reconstruye(d, 'entra').split(' ').map(clave), palabras(mal).map(clave), `${t.id}: la incorrecta no se reconstruye`);
    assert.deepEqual(reconstruye(d, 'sale').split(' ').map(clave), palabras(bien).map(clave), `${t.id}: la correcta no se reconstruye`);
    assert.ok(d.tramos >= 0 && d.compartidas >= 0 && d.compartidas <= 1);
    assert.equal(d.claro, d.compartidas >= MIN_COMPARTIDAS && d.tramos <= MAX_TRAMOS);
    if (d.claro) {
      claros++;
      if (d.piezas.some((p) => p.tipo === 'letras')) conLetras++;
      if (d.piezas.some((p) => p.tipo === 'sale' || p.tipo === 'entra')) conPalabras++;
    } else fundidos++;
  }
  console.log(`      ${claros} se transforman (${conLetras} con letras que cambian, ${conPalabras} con palabras que salen o entran) y ${fundidos} van con fundido`);
  assert.equal(claros + fundidos, errores.length);
  assert.ok(claros >= errores.length / 2, 'se esperaba que la mayoría se transforme');
});

prueba('diff: los índices de tacha y de entrada van de izquierda a derecha, sin huecos, y la transformación cabe en 1.5 s', () => {
  const motion = leer('src/theme/motion.ts');
  const numero = (re, nombre) => {
    const m = motion.match(re);
    assert.ok(m, `no encontré ${nombre} en motion.ts`);
    return Number(m[1]);
  };
  const BASE = numero(/base:\s*(\d+)/, 'motionDuration.base');
  const LENTO = numero(/lento:\s*(\d+)/, 'motionDuration.lento');
  const PAUSA = numero(/motionError = \{[^}]*pausa:\s*(\d+)/, 'motionError.pausa');
  const ENTRA = numero(/motionError = \{[^}]*entra:\s*(\d+)/, 'motionError.entra');
  const PASO = numero(/motionEscalon = \{\s*ms:\s*(\d+)/, 'motionEscalon.ms');
  const TOPE = numero(/max:\s*(\d+)/, 'motionEscalon.max');
  const escalon = (i) => Math.min(i, TOPE - 1) * PASO;

  let peor = 0;
  for (const t of errores) {
    const d = diffFrase(t.mal, t.bien);
    const { plan, tachas, entradas } = numerarCambios(d.piezas);
    assert.equal(plan.length, d.piezas.length);
    assert.equal(tachas, d.piezas.filter((p) => p.tipo === 'sale' || p.tipo === 'letras').length, `${t.id}: tachas`);
    assert.deepEqual(
      plan.filter((n) => n.tacha >= 0).map((n) => n.tacha),
      Array.from({ length: tachas }, (_, i) => i),
      `${t.id}: las tachas no van en orden`
    );
    const conEntrada = d.piezas.reduce((n, p) => n + (p.tipo === 'entra' ? 1 : p.tipo === 'letras' ? p.partes.filter((x) => x.tipo === 'entra').length : 0), 0);
    assert.equal(entradas, conEntrada, `${t.id}: entradas`);
    let esperado = 0;
    for (const n of plan) {
      const cuantas = n.pieza.tipo === 'entra' ? 1 : n.pieza.tipo === 'letras' ? n.pieza.partes.filter((x) => x.tipo === 'entra').length : 0;
      assert.equal(n.entra, cuantas > 0 ? esperado : -1, `${t.id}: lugar de entrada`);
      esperado += cuantas;
    }
    if (!d.claro) continue;
    const tacha = tachas === 0 ? 0 : BASE + escalon(tachas - 1);
    const fin = tacha + PAUSA + ENTRA + (entradas === 0 ? 0 : escalon(entradas - 1)) + LENTO;
    peor = Math.max(peor, fin);
  }
  console.log(`      la transformación más larga dura ${peor} ms`);
  assert.ok(peor <= 1500, `la transformación más larga tarda ${peor} ms`);
});

/* ---------- datos ---------- */

prueba('el archivo es versión 3, con ids únicos y cada tema en un bloque que existe', () => {
  assert.equal(datos.version, 3);
  assert.ok(Object.keys(datos.bloques).length > 0 && temas.length > 0);
  assert.equal(new Set(temas.map((t) => t.id)).size, temas.length, 'ids repetidos');
  for (const t of temas) assert.ok(datos.bloques[t.bloque], `${t.id} en bloque ${t.bloque}`);
  for (const b of Object.keys(datos.bloques)) assert.ok(temas.some((t) => t.bloque === b), `bloque ${b} vacío`);
});

prueba('todos los temas son v3 y traen lo que la pantalla dibuja', () => {
  for (const t of temas) {
    assert.ok(G.esTemaV3(t), `${t.id}: no es v3`);
    assert.ok(t.titulo && t.idea && G.conDatos(t.ejemplos) && G.conDatos(t.errores) && G.conDatos(t.ejercicios), `${t.id}: incompleto`);
    for (const e of t.ejemplos) assert.ok(e.en && e.es, `${t.id}: ejemplo incompleto`);
  }
});

/**
 * La pantalla y todo lo de la feature gramática que importa, siguiendo imports (componentes incluidos): ruta → texto.
 * Leer solo el archivo de la pantalla dejó ciego al check cuando el audio se fue a un componente hijo.
 */
function arbolDePantalla(rel) {
  const feature = path.join(ROOT, 'src', 'features', 'gramatica') + path.sep;
  const resolver = (spec, desde) => {
    const base = spec.startsWith('@/') ? path.join(ROOT, 'src', spec.slice(2)) : spec.startsWith('.') ? path.resolve(path.dirname(desde), spec) : null;
    if (!base) return null;
    for (const e of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
      if (fs.existsSync(base + e) && fs.statSync(base + e).isFile()) return base + e;
    }
    return null;
  };
  const archivos = new Map();
  const pendientes = [path.join(ROOT, rel)];
  while (pendientes.length > 0) {
    const f = pendientes.shift();
    if (archivos.has(f)) continue;
    const src = fs.readFileSync(f, 'utf8');
    archivos.set(f, src);
    for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const destino = resolver(m[1], f);
      if (destino && destino.startsWith(feature)) pendientes.push(destino);
    }
  }
  return archivos;
}

/** Los componentes de un archivo que dibujan audio: los que renderizan <AudioButton> o a otro de ellos. */
function componentesConAudio(src) {
  const cuerpos = new Map();
  const cortes = [...src.matchAll(/^(?:export )?function (\w+)\(/gm)];
  cortes.forEach((m, i) => cuerpos.set(m[1], src.slice(m.index, cortes[i + 1]?.index ?? src.indexOf('const styles'))));
  const conAudio = new Set();
  let crecio = true;
  while (crecio) {
    crecio = false;
    for (const [nombre, cuerpo] of cuerpos) {
      if (conAudio.has(nombre)) continue;
      if (/<AudioButton\b/.test(cuerpo) || [...conAudio].some((c) => new RegExp(`<${c}\\b`).test(cuerpo))) {
        conAudio.add(nombre);
        crecio = true;
      }
    }
  }
  return conAudio;
}

prueba('el audio de cada ejemplo, uso y forma es una ruta guardada de su propio tema, y la pantalla lo reproduce en usos, ejemplos y ejemplos de formas', () => {
  for (const t of temas) {
    const conAudio = [...t.ejemplos, ...(t.usos ?? []), ...Object.values(t.formas ?? {}).flatMap((f) => f?.ejemplos ?? [])];
    for (const e of conAudio.filter((x) => 'audio' in x)) {
      assert.match(e.audio, new RegExp(`^aud/gram/${t.id}_(ej|uso|afi|neg|int)\\d+\\.mp3$`), `${t.id}: ${e.audio}`);
    }
  }
  const arbol = arbolDePantalla('src/features/gramatica/screens/GramaticaTemaScreen.tsx');
  const secciones = path.join(ROOT, 'src', 'features', 'gramatica', 'components', 'SeccionesV3.tsx');
  assert.ok(arbol.has(secciones), 'la pantalla dibuja sus secciones con SeccionesV3.tsx');
  const src = arbol.get(secciones);
  assert.match(src, /import\s*\{[^}]*\bAudioButton\b[^}]*\}\s*from\s*'@\/shared\/ui'/, 'SeccionesV3 importa AudioButton');
  const conAudio = componentesConAudio(src);
  for (const c of ['ListaUsos', 'ListaEjemplos', 'FormaTema']) {
    assert.ok(conAudio.has(c), `${c} dibuja el botón de audio (usos, ejemplos y ejemplos de formas)`);
  }
  // Las piezas de la gramática vieja (v2) no vuelven, en ningún archivo del árbol de la pantalla.
  for (const [f, texto] of arbol) {
    assert.ok(!/EjemploFrase|ErrorQueSeCorrige/.test(texto), `${path.relative(ROOT, f)}: pieza de la gramática vieja`);
  }
});

prueba('dentro de cada bloque los temas van de nivel 1 a 5', () => {
  for (const b of Object.keys(datos.bloques)) {
    const niveles = temas.filter((t) => t.bloque === b).map((t) => t.nivel);
    assert.deepEqual(niveles, [...niveles].sort((x, y) => x - y), b);
  }
});

prueba('gratis es un campo del tema: los 3 más fáciles de cada bloque, y el muro lo lee a él y no a la posición', () => {
  for (const t of temas) assert.equal(typeof t.gratis, 'boolean', `${t.id}: sin gratis`);
  for (const b of Object.keys(datos.bloques)) {
    const lista = temas.filter((t) => t.bloque === b);
    const abiertos = lista.filter((t) => t.gratis);
    assert.equal(abiertos.length, 3, `${b}: ${abiertos.length} gratis`);
    const nivelMasAltoAbierto = Math.max(...abiertos.map((t) => t.nivel));
    for (const t of lista.filter((x) => !x.gratis)) assert.ok(t.nivel >= nivelMasAltoAbierto, `${b}: ${t.id} es más fácil que uno gratis`);
  }
  const lista = leer('src/features/gramatica/screens/GramaticaScreen.tsx');
  assert.match(lista, /!tema\.gratis && !clavesVistas\.has\(`gramatica:\$\{tema\.id\}`\)/);
  const pantalla = leer('src/features/gramatica/screens/GramaticaTemaScreen.tsx');
  assert.match(pantalla, /if \(tema\.gratis\) return cuerpo;/);
  assert.match(pantalla, /<MuroDesbloqueo/);
  for (const src of [lista, pantalla]) assert.ok(!/GRATIS_POR_BLOQUE|posicion/.test(src), 'el muro no cuenta posiciones');
  assert.match(leer('src/config/anuncios.ts'), /export const MUROS_ACTIVOS = false as boolean;/);
});

/* ---------- ejercicios ---------- */

prueba('cada ejercicio trae tantos huecos como respuestas, y su respuesta se califica bien a sí misma', () => {
  for (const t of temas) {
    for (const e of t.ejercicios) {
      assert.equal(G.partirHueco(e.hueco).huecos, G.respuestasEsperadas(e.respuesta).length, `${t.id}: ${e.hueco}`);
      assert.ok(G.calificarEjercicio(e.respuesta, G.respuestasEsperadas(e.respuesta)).every(Boolean), `${t.id}: ${e.respuesta}`);
    }
  }
});

prueba('calificar: ignora mayúsculas, espacios de más y el apóstrofo curvo; « / » son huecos que se califican aparte', () => {
  assert.deepEqual(G.calificarEjercicio("don't", ['  DON’T ']), [true]);
  assert.deepEqual(G.calificarEjercicio('used to', ['used    to']), [true]);
  assert.deepEqual(G.calificarEjercicio('used', ['use']), [false]);
  assert.deepEqual(G.calificarEjercicio('used / to / working', ['Used', 'to', 'work']), [true, true, false]);
  assert.deepEqual(G.calificarEjercicio('do / live', ['', 'live']), [false, true]);
  assert.deepEqual(G.calificarEjercicio('do / live', ['do']), [false], 'una cuenta de huecos distinta nunca se marca bien a medias');
  assert.equal(G.conDatos([]), false);
  assert.equal(G.conDatos(undefined), false);
});

/* ---------- la pantalla ---------- */

prueba('la pantalla sigue el orden de secciones, deja «Mis notas» al final y usa el helper de negritas', () => {
  const src = leer('src/features/gramatica/screens/GramaticaTemaScreen.tsx');
  const orden = ['"Qué es"', 'ListaUsos', 'ListaFormas', 'RespuestasCortas', 'ListaFormacion', '"Así se dice"', 'ListaErrores', 'ListaAlHablar', 'ListaSeConfunde', '"Ojo"', 'ListaEjercicios', '"Mis notas"'];
  const desde = src.indexOf('const cuerpo');
  const pos = orden.map((x) => src.indexOf(x, desde));
  pos.forEach((p, i) => assert.ok(p > 0, `falta ${orden[i]}`));
  for (let i = 1; i < pos.length; i++) assert.ok(pos[i] > pos[i - 1], `${orden[i]} va después de ${orden[i - 1]}`);
  assert.ok(src.includes('TextoNegrita'));
  assert.ok(!/function Negrita/.test(src));
});

console.log(`\ncheck:gramatica ${total} pruebas ok (${temas.length} temas, ${errores.length} errores)\n`);
