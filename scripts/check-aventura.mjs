/**
 * Prueba el modo Aventura sobre los 15 escenarios reales (assets/data/escenarios) y su máquina de estados
 * (src/domain/aventura.ts):
 *
 *   node scripts/check-aventura.mjs
 *
 *  - forma: 5 actos de 8 nodos, 3 opciones por nodo con puntajes +2, 0 y -2, sin texto vacío;
 *  - audios: ningún nombre se repite en los 15 escenarios;
 *  - bordes exactos: 5 → a2a, 4 → a2b, 25 → bueno, 24 → triste, 6 → triste, 5 → malo, piso -48 → malo;
 *  - toda partida posible llega a un final, sin estados muertos;
 *  - la imagen de cada acto sale de un solo nombre (rutaImagenActo).
 *
 * aventura.ts solo importa tipos: se transpila en memoria con typescript, sin jest.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const cargar = async (rel) => {
  const js = ts.transpileModule(leer(rel), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const A = await cargar('src/domain/aventura.ts');
const DIR = 'assets/data/escenarios';
const archivos = fs.readdirSync(path.join(ROOT, DIR)).filter((f) => f.endsWith('.json')).sort();
const escenarios = archivos.map((f) => ({ archivo: f, esc: JSON.parse(leer(`${DIR}/${f}`)) }));

const ACTOS = ['a1', 'a2a', 'a2b', 'a3a', 'a3b'];
const PISO = -2 * A.TOTAL_PASOS_ESCENARIO;

let total = 0;
const prueba = (nombre, fn) => {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
};

/** Juega desde el principio eligiendo, en cada turno, la opción con el puntaje dado. */
function jugar(esc, puntajes) {
  let avance = A.estadoInicial(esc.id, 0);
  for (const p of puntajes) {
    const t = A.nodoActual(esc, avance);
    assert.ok(t, `${esc.id}: sin nodo en ${avance.actoId}#${avance.nodoIdx}`);
    const op = t.nodo.opciones.find((o) => o.puntos === p);
    avance = A.avanzarDecision(esc, avance, op, 0).siguiente;
  }
  return avance;
}

/** 8 decisiones que suman exactamente `meta` (par, entre -16 y 16). */
function actoQueSuma(meta) {
  const out = [];
  let resto = meta;
  for (let i = 0; i < 8; i++) {
    const p = resto > 0 ? 2 : resto < 0 ? -2 : 0;
    out.push(p);
    resto -= p;
  }
  assert.equal(resto, 0, `no se puede sumar ${meta} en un acto`);
  return out;
}

/* ---------- forma de los datos ---------- */

prueba('hay 15 escenarios, esc_01..esc_15, con id igual al archivo', () => {
  assert.equal(escenarios.length, 15);
  escenarios.forEach(({ archivo, esc }, i) => {
    assert.equal(archivo, `esc_${String(i + 1).padStart(2, '0')}.json`);
    assert.equal(esc.id, archivo.replace('.json', ''));
  });
});

prueba('cada escenario: 5 actos (a1, a2a, a2b, a3a, a3b) de 8 nodos', () => {
  for (const { esc } of escenarios) {
    assert.deepEqual(esc.actos.map((a) => a.id), ACTOS, esc.id);
    for (const acto of esc.actos) assert.equal(acto.nodos.length, 8, `${esc.id}/${acto.id}`);
  }
});

prueba('cada nodo: 3 opciones con puntajes exactamente +2, 0 y -2', () => {
  for (const { esc } of escenarios) {
    for (const acto of esc.actos) {
      for (const nodo of acto.nodos) {
        assert.equal(nodo.opciones.length, 3, `${esc.id}/${nodo.id}`);
        assert.deepEqual(nodo.opciones.map((o) => o.puntos).sort((a, b) => a - b), [-2, 0, 2], `${esc.id}/${nodo.id}`);
      }
    }
  }
});

prueba('ramas: a1 y los a2 ramifican con umbral 5; los a3 cierran; hay final bueno, triste y malo', () => {
  for (const { esc } of escenarios) {
    const porId = new Map(esc.actos.map((a) => [a.id, a]));
    assert.deepEqual(porId.get('a1').siguiente, { umbral: 5, si_mayor: 'a2a', si_menor: 'a2b' }, esc.id);
    for (const id of ['a2a', 'a2b']) assert.deepEqual(porId.get(id).siguiente, { umbral: 5, si_mayor: 'a3a', si_menor: 'a3b' }, `${esc.id}/${id}`);
    for (const id of ['a3a', 'a3b']) assert.equal(porId.get(id).siguiente, null, `${esc.id}/${id}`);
    assert.deepEqual(esc.finales.map((f) => f.cual).sort(), ['bueno', 'malo', 'triste'], esc.id);
  }
});

prueba('ningún texto vacío (todas las cadenas de los 15 JSON)', () => {
  const vacias = [];
  const recorrer = (v, ruta) => {
    if (typeof v === 'string') {
      if (v.trim() === '') vacias.push(ruta);
    } else if (Array.isArray(v)) v.forEach((x, i) => recorrer(x, `${ruta}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) recorrer(x, `${ruta}.${k}`);
  };
  for (const { esc } of escenarios) recorrer(esc, esc.id);
  assert.deepEqual(vacias, []);
});

prueba('nombres de audio únicos en los 15 escenarios (nodos, respuestas y finales)', () => {
  const vistos = new Map();
  const repetidos = [];
  const anotar = (audio, donde) => {
    assert.ok(typeof audio === 'string' && audio.trim() !== '', `${donde}: audio vacío`);
    if (vistos.has(audio)) repetidos.push(`${audio} (${vistos.get(audio)} y ${donde})`);
    else vistos.set(audio, donde);
  };
  for (const { esc } of escenarios) {
    for (const acto of esc.actos) {
      for (const nodo of acto.nodos) {
        anotar(nodo.audio, `${esc.id}/${nodo.id}`);
        nodo.opciones.forEach((o, i) => anotar(o.respuesta_audio, `${esc.id}/${nodo.id}#${i}`));
      }
    }
    for (const f of esc.finales) anotar(f.audio, `${esc.id}/final_${f.cual}`);
  }
  assert.deepEqual(repetidos, []);
  assert.equal(vistos.size, 15 * (5 * 8 * 4 + 3));
});

/* ---------- máquina de estados: bordes exactos ---------- */

prueba('acto 1: cerrar con 5 lleva a a2a y con 4 a a2b', () => {
  for (const { esc } of escenarios) {
    const ultimo = { ...A.estadoInicial(esc.id, 0), nodoIdx: 7, pasosHechos: 7 };
    const op = (p) => esc.actos[0].nodos[7].opciones.find((o) => o.puntos === p);
    const cierra = (puntos, p) => A.avanzarDecision(esc, { ...ultimo, puntos }, op(p), 0);
    assert.equal(cierra(5, 0).siguiente.actoId, 'a2a', `${esc.id}: 5`);
    assert.equal(cierra(4, 0).siguiente.actoId, 'a2b', `${esc.id}: 4`);
    assert.equal(cierra(3, 2).siguiente.actoId, 'a2a', `${esc.id}: 3+2`);
    assert.equal(cierra(6, -2).siguiente.actoId, 'a2b', `${esc.id}: 6-2`);
    const r = cierra(5, 0);
    assert.deepEqual([r.cambioActo, r.siguiente.nodoIdx, r.siguiente.estado], [true, 0, 'en_curso']);
    // Jugando desde el principio: 6 entra a a2a y 4 a a2b.
    assert.equal(jugar(esc, actoQueSuma(6)).actoId, 'a2a');
    assert.equal(jugar(esc, actoQueSuma(4)).actoId, 'a2b');
  }
});

prueba('finales: 25 bueno, 24 triste, 6 triste, 5 malo, piso -48 malo', () => {
  assert.equal(PISO, -48);
  for (const { esc } of escenarios) {
    for (const actoId of ['a3a', 'a3b']) {
      const a3 = esc.actos.find((a) => a.id === actoId);
      const ultimo = { ...A.estadoInicial(esc.id, 0), actoId, nodoIdx: 7, pasosHechos: 23 };
      const cero = a3.nodos[7].opciones.find((o) => o.puntos === 0);
      for (const [p, cual] of [[25, 'bueno'], [24, 'triste'], [6, 'triste'], [5, 'malo'], [PISO, 'malo']]) {
        const r = A.avanzarDecision(esc, { ...ultimo, puntos: p }, cero, 0);
        assert.equal(r.siguiente.estado, 'terminado', `${esc.id}/${actoId}: ${p}`);
        assert.equal(r.siguiente.finalCual, cual, `${esc.id}/${actoId}: ${p} → ${r.siguiente.finalCual}`);
        assert.equal(r.finalElegido?.cual, cual);
        assert.equal(r.siguiente.pasosHechos, 24);
      }
    }
  }
});

prueba('partidas completas: todo +2 da bueno, todo 0 da malo, todo -2 toca el piso y da malo', () => {
  for (const { esc } of escenarios) {
    const n = A.TOTAL_PASOS_ESCENARIO;
    const arriba = jugar(esc, Array(n).fill(2));
    assert.deepEqual([arriba.estado, arriba.puntos, arriba.finalCual, arriba.pasosHechos], ['terminado', 48, 'bueno', 24]);
    const plano = jugar(esc, Array(n).fill(0));
    assert.deepEqual([plano.estado, plano.puntos, plano.finalCual], ['terminado', 0, 'malo']);
    const abajo = jugar(esc, Array(n).fill(-2));
    assert.deepEqual([abajo.estado, abajo.puntos, abajo.finalCual], ['terminado', PISO, 'malo']);
    assert.equal(A.nodoActual(esc, abajo), null);
  }
});

prueba('toda partida posible llega a un final en 24 pasos, sin estados muertos', () => {
  for (const { esc } of escenarios) {
    // Estado = acto + nodo + puntos: con +2/0/-2 son pocos y se recorren todos.
    let frontera = new Map([['a1|0|0', A.estadoInicial(esc.id, 0)]]);
    const finales = new Set();
    const actosVistos = new Set(['a1']);
    for (let paso = 0; paso < A.TOTAL_PASOS_ESCENARIO; paso++) {
      const siguiente = new Map();
      for (const avance of frontera.values()) {
        const t = A.nodoActual(esc, avance);
        assert.ok(t, `${esc.id}: estado muerto en ${avance.actoId}#${avance.nodoIdx} con ${avance.puntos}`);
        for (const op of t.nodo.opciones) {
          const s = A.avanzarDecision(esc, avance, op, 0).siguiente;
          assert.equal(s.pasosHechos, paso + 1);
          if (s.estado === 'terminado') {
            assert.equal(paso + 1, A.TOTAL_PASOS_ESCENARIO, `${esc.id}: terminó en el paso ${paso + 1}`);
            assert.ok(['bueno', 'triste', 'malo'].includes(s.finalCual), `${esc.id}: final ${s.finalCual}`);
            finales.add(s.finalCual);
          } else {
            actosVistos.add(s.actoId);
            siguiente.set(`${s.actoId}|${s.nodoIdx}|${s.puntos}`, s);
          }
        }
      }
      frontera = siguiente;
    }
    assert.equal(frontera.size, 0, `${esc.id}: quedan partidas sin terminar tras 24 pasos`);
    assert.deepEqual([...finales].sort(), ['bueno', 'malo', 'triste'], `${esc.id}: finales alcanzables`);
    assert.deepEqual([...actosVistos].sort(), [...ACTOS].sort(), `${esc.id}: actos alcanzables`);
  }
});

prueba('un avance terminado o fuera de rango no da nodo (no se juega de más)', () => {
  const { esc } = escenarios[0];
  const base = A.estadoInicial(esc.id, 0);
  assert.equal(A.nodoActual(esc, { ...base, estado: 'terminado' }), null);
  assert.equal(A.nodoActual(esc, { ...base, nodoIdx: 8 }), null);
  assert.equal(A.nodoActual(esc, { ...base, actoId: 'zz' }), null);
  assert.deepEqual([A.numeroActo('a1'), A.numeroActo('a2b'), A.numeroActo('a3a')], [1, 2, 3]);
});

/* ---------- imagen por acto ---------- */

prueba('imagen por acto: 75 rutas distintas, un solo lugar arma el nombre', () => {
  const rutas = new Set();
  for (const { esc } of escenarios) {
    for (const acto of esc.actos) {
      const r = A.rutaImagenActo(esc.id, acto.id);
      assert.match(r, /^img\/aventura\/esc_\d{2}_a(1|2a|2b|3a|3b)\.webp$/);
      rutas.add(r);
    }
  }
  assert.equal(rutas.size, 75);
  assert.equal(A.rutaImagenActo('esc_07', 'a2b'), 'img/aventura/esc_07_a2b.webp');
  for (const rel of ['src/features/aventura/screens/AventuraScreen.tsx', 'src/features/aventura/components/EscenaActo.tsx']) {
    assert.doesNotMatch(leer(rel), /img\/aventura/, `${rel} arma el nombre por su cuenta`);
  }
  assert.match(leer('src/features/aventura/screens/AventuraScreen.tsx'), /<EscenaActo /);
});

prueba('todo lo que se lee en inglés trae su español: la línea, las opciones, la respuesta y el final', () => {
  const falta = [];
  const SIN_MARCA = /(?<!\p{L})(manana|nino|nina|ninos|ano|anos|dona|senor|senora|dia|dias|telefono|despues|detras|atras|ahi|tambien|perdon|razon|numero|cafe|estan|habia|\p{L}+cion|\p{L}+sion)(?!\p{L})/iu;
  const ver = (es, donde) => {
    if (typeof es !== 'string' || !es.trim()) falta.push(donde);
    else if (SIN_MARCA.test(es)) falta.push(`${donde}: sin acento «${es}»`);
  };
  for (const { esc } of escenarios) {
    for (const n of esc.actos.flatMap((a) => a.nodos)) {
      ver(n.texto_es, `${esc.id} ${n.id}`);
      for (const o of n.opciones) {
        ver(o.texto_es, `${esc.id} ${n.id} opción`);
        ver(o.respuesta_es, `${esc.id} ${n.id} respuesta`);
      }
    }
    for (const f of esc.finales) ver(f.texto_es, `${esc.id} final ${f.cual}`);
  }
  assert.deepEqual(falta, []);
  const pantalla = leer('src/features/aventura/screens/AventuraScreen.tsx');
  for (const campo of ['nodo.texto_es', 'eleccion.opcion.respuesta_es', 'eleccion.opcion.texto_es']) assert.ok(pantalla.includes(campo), `la pantalla no enseña ${campo}`);
  assert.match(leer('src/features/aventura/components/OpcionesNodo.tsx'), /traduccion=\{opcion\.texto_es\}/);
  assert.match(leer('src/features/aventura/components/VistaFinalAventura.tsx'), /finalElegido\.texto_es/);
});

prueba('los textos en español llevan sus acentos y sus eñes', () => {
  // Only words that do not exist without the mark, so a right text can never fail here.
  const sinMarca = new RegExp(`\\b(${[
    'mama|manana|nino|nina|ninos|ninas|ano|anos|cunada|cunado|dona|senora|senor|pequeno|espanol|ensena|sueno|dia|dias|tia|tio|tios|telefono|rapido',
    'despues|detras|atras|ahi|tambien|ademas|adios|jamas|quizas|razon|ingles|sabado|limite|limites|pesame|dificil|facil|util|cafe|cafeteria|bateria',
    'murio|pidio|salio|volvio|subio|durmio|escribio|encontro|traiciono|eligio|leiste|estan|habia|podia|podias|podian|querias|sabias|tenias|frio|vacio|comodo',
    'plastico|medico|paramedicos|panteon|sillon|cajon|salon|perdon|escalon|comite|avaluo|decirselo|numero|numeros|ultimo|ultima|unico|unica|\\w+cion|\\w+sion',
  ].join('|')})\\b`, 'giu');
  const CLAVES = new Set(['tema', 'gancho', 'situacion', 'aprendizaje', 'nombre', 'quien']);
  const malas = [];
  const recorrer = (v, archivo) => {
    if (Array.isArray(v)) return v.forEach((x) => recorrer(x, archivo));
    if (v === null || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (CLAVES.has(k) && typeof x === 'string') malas.push(...(x.replace(/"[^"]*"/g, '').normalize('NFC').match(sinMarca) ?? []).map((p) => `${archivo} ${k}: ${p}`));
      else recorrer(x, archivo);
    }
  };
  escenarios.forEach(({ archivo, esc }) => recorrer(esc, archivo));
  assert.deepEqual(malas, []);
});

console.log(`\ncheck:aventura ${total} pruebas ok\n`);
