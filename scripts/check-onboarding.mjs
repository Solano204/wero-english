/**
 * Prueba la navegación de los primeros pasos (src/features/cuenta/hooks/usePrimerosPasos.ts):
 *
 *   node scripts/check-onboarding.mjs
 *
 *  - el orden: intro → p1 → p2 → meta → resumen;
 *  - atras() desde cada paso, también cuando se entra a meta (o a una pregunta) desde el resumen con «Cambiar»;
 *  - al cerrar se guarda metaDiaria en la misma escritura que el resto del perfil.
 *
 * El hook corre en un React mínimo (useState con casillas, se vuelve a llamar después de cada acción) y con
 * dobles de los stores y servicios; perfilInicial.ts es el real. Todo se transpila en memoria con typescript.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');

function cargar(rel, deps = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(ROOT, rel), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const modulo = { exports: {} };
  const requerir = (id) => {
    if (!(id in deps)) throw new Error(`${rel} importa ${id} y el check no lo simula`);
    return deps[id];
  };
  new Function('module', 'exports', 'require', outputText)(modulo, modulo.exports, requerir);
  return modulo.exports;
}

let total = 0;
const prueba = async (nombre, fn) => {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
};

/* ---------- React mínimo y dobles ---------- */

let casillas = [];
let cursor = 0;
const useState = (inicial) => {
  const i = cursor++;
  if (!(i in casillas)) casillas[i] = typeof inicial === 'function' ? inicial() : inicial;
  return [casillas[i], (v) => (casillas[i] = typeof v === 'function' ? v(casillas[i]) : v)];
};

const USUARIO = { id: 7 };
let escrituras = [];
let notifDisponible = false;
let consiente = false;
let permiso = false;
const ajustes = {
  niveles: [],
  horaNotificacion: '09:00',
  notifDesde: '09:00',
  notifHasta: '21:00',
  notifPorDia: 4,
  onboardingBorrador: null,
  set: async () => {},
  setVarios: async (usuarioId, valores) => void escrituras.push({ usuarioId, valores }),
};

const perfil = cargar('src/domain/perfilInicial.ts');
const { usePrimerosPasos } = cargar('src/features/cuenta/hooks/usePrimerosPasos.ts', {
  react: { useState },
  'zustand/react/shallow': { useShallow: (f) => f },
  '@/estado/useAuthStore': { useAuthStore: (sel) => sel({ user: USUARIO }) },
  '@/estado/useSettingsStore': { useSettingsStore: (sel) => sel(ajustes) },
  '@/data/contenido': { loadContent: () => ({ notificaciones: {} }) },
  '@/services/notificaciones': {
    isAvailable: () => (notifDisponible ? { ok: true } : { ok: false, motivo: 'expo-go' }),
    requestPermission: async () => permiso,
    setupChannel: async () => {},
    scheduleNext: async () => {},
  },
  '@/services/fallas': { sinEsperar: () => {} },
  '@/shared/ui/HojaConsentimiento': { useConsentimiento: () => ({ pedir: async () => consiente, hoja: null }) },
  '@/domain/perfilInicial': perfil,
});

/** Monta el hook de cero y devuelve `h()`, que lo vuelve a "renderizar" con el estado actual. */
function montar() {
  casillas = [];
  escrituras = [];
  const h = () => {
    cursor = 0;
    return usePrimerosPasos();
  };
  h();
  return h;
}
const paso = (h) => h().paso;

/** Lleva el hook hasta el resumen por el camino normal. */
function hastaResumen(h) {
  h().empezar();
  h().elegirLimpio(true);
  h().siguiente();
  h().siguiente();
  h().continuarDesdeMeta();
  assert.equal(paso(h), 'resumen');
}

/* ---------- pruebas ---------- */

await prueba('orden: intro → p1 → p2 → meta → resumen', () => {
  const h = montar();
  const vistos = [paso(h)];
  h().empezar();
  vistos.push(paso(h));
  h().siguiente();
  assert.equal(paso(h), 'p1', 'sin contestar p1 no avanza');
  h().elegirLimpio(false);
  h().siguiente();
  vistos.push(paso(h));
  h().siguiente();
  vistos.push(paso(h));
  h().siguiente();
  assert.equal(paso(h), 'meta', 'en meta solo avanza continuarDesdeMeta');
  h().continuarDesdeMeta();
  vistos.push(paso(h));
  assert.deepEqual(vistos, ['intro', 'p1', 'p2', 'meta', 'resumen']);
  assert.equal(h().alcanzado, perfil.indicePaso('resumen'));
});

await prueba('atras() desde cada paso: resumen → meta → p2 → p1, y ahí se queda', () => {
  const h = montar();
  hastaResumen(h);
  const vistos = [];
  for (let i = 0; i < 4; i++) {
    h().atras();
    vistos.push(paso(h));
  }
  assert.deepEqual(vistos, ['meta', 'p2', 'p1', 'p1']);
  assert.equal(h().direccion, 'atras');
  const nuevo = montar();
  nuevo().atras();
  assert.equal(paso(nuevo), 'intro');
});

await prueba('«Cambiar» la meta desde el resumen: atras() y continuar regresan al resumen', () => {
  const h = montar();
  hastaResumen(h);
  h().cambiarMetaDesdeResumen();
  assert.equal(paso(h), 'meta');
  h().atras();
  assert.equal(paso(h), 'resumen');
  h().cambiarMetaDesdeResumen();
  h().setMetaDiaria(30);
  h().continuarDesdeMeta();
  assert.equal(paso(h), 'resumen');
  assert.equal(h().metaDiaria, 30);
  // De vuelta en el resumen, atras() es el camino normal: a meta y luego a p2 (no al resumen otra vez).
  h().atras();
  assert.equal(paso(h), 'meta');
  h().atras();
  assert.equal(paso(h), 'p2');
});

await prueba('«Cambiar» una pregunta desde el resumen: atras() y siguiente() regresan al resumen, sin pasar por meta', () => {
  for (const destino of ['p1', 'p2']) {
    const h = montar();
    hastaResumen(h);
    h().cambiarDesdeResumen(destino);
    assert.equal(paso(h), destino);
    h().atras();
    assert.equal(paso(h), 'resumen', `${destino}: atras`);
    h().cambiarDesdeResumen(destino);
    h().siguiente();
    assert.equal(paso(h), 'resumen', `${destino}: siguiente`);
  }
  // Cambiar p1 y luego saltar a p2 por la barra: ya no "regresa al resumen" de la vez anterior.
  const h = montar();
  hastaResumen(h);
  h().cambiarDesdeResumen('p1');
  h().irA('p2');
  assert.equal(paso(h), 'p2');
  h().atras();
  assert.equal(paso(h), 'p1');
});

await prueba('al cerrar con «Listo» se guarda metaDiaria en la misma escritura que el perfil', async () => {
  const h = montar();
  hastaResumen(h);
  h().cambiarPorDia(6);
  h().cambiarVentana('15:00', '21:00');
  h().cambiarMetaDesdeResumen();
  h().setMetaDiaria(5);
  h().continuarDesdeMeta();
  await h().terminar();
  assert.equal(escrituras.length, 1);
  assert.deepEqual(escrituras[0], {
    usuarioId: USUARIO.id,
    valores: {
      modoLimpio: true,
      notifPorDia: 6,
      notifDesde: '15:00',
      notifHasta: '21:00',
      metaDiaria: 5,
      onboardingBorrador: null,
      onboardingHecho: true,
    },
  });
});

await prueba('al cerrar por el camino de avisos también va metaDiaria (sin avisos, con «Ahora no» y con permiso)', async () => {
  const casos = [
    [false, false, false, undefined],
    [true, false, false, false],
    [true, true, true, true],
  ];
  for (const [disponible, acepta, otorga, notificaciones] of casos) {
    notifDisponible = disponible;
    consiente = acepta;
    permiso = otorga;
    const h = montar();
    hastaResumen(h);
    h().cambiarMetaDesdeResumen();
    h().setMetaDiaria(30);
    h().continuarDesdeMeta();
    await h().pedirNotificaciones();
    assert.equal(escrituras.length, 1, `disponible=${disponible} acepta=${acepta}`);
    const v = escrituras[0].valores;
    assert.deepEqual([v.metaDiaria, v.modoLimpio, v.onboardingHecho, v.notificaciones], [30, true, true, notificaciones]);
  }
  notifDisponible = consiente = permiso = false;
});

console.log(`\ncheck:onboarding ${total} pruebas ok\n`);
