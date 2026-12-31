/**
 * Un botón que nadie ha tocado no deja trabajo pendiente en Reanimated: npm run check:boton-reposo
 *
 * El 31 dic 2026 la app se congeló más de 5 s en «Cómo suena de verdad» (ANR): cada `Presionable` encolaba al montar
 * una transformación en reposo, y cada icono dibujado volvía a aplicar la cola entera. Aquí se monta el botón real y se
 * mira qué devuelve su estilo animado:
 *
 *  - sin tocar: vacío, y dos vacíos no cuentan como cambio (un `transform` nuevo siempre cuenta);
 *  - al presionar, al acertar y al fallar: sí se mueve, y vuelve a su lugar;
 *  - con «reducir movimiento»: nunca se mueve;
 *  - «reducir movimiento» se le pregunta al sistema una sola vez para todos los botones.
 */
import assert from 'node:assert/strict';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

/** Reanimated de mentira: los valores se quedan con su destino y cada estilo guarda su función para volver a leerlo. */
function mundoCon(reducido) {
  const estilos = [];
  const mundo = crearMundo({
    'react-native': { Pressable: 'Pressable', StyleSheet: { create: (x) => x } },
    'react-native-reanimated': {
      __esModule: true,
      default: { createAnimatedComponent: (c) => c },
      Easing: cualquiera(),
      Keyframe: class {},
      useSharedValue: (inicial) => {
        let v = inicial;
        return { get: () => v, set: (n) => void (v = n) };
      },
      useAnimatedStyle: (f) => {
        estilos.push(f);
        return f();
      },
      withTiming: (v) => v,
      withSequence: (...v) => v[0],
    },
    'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/motion.ts')[k] ?? mundo.cargar('src/theme/tokens.ts')[k] ?? cualquiera() }),
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => reducido },
  });
  const { Presionable } = mundo.cargar('src/shared/ui/Presionable.tsx');
  const montar = (props = {}) => {
    const nodo = mundo.aplanar([mundo.montar(mundo.jsx(Presionable, props))].flat()).find((n) => n.type === 'Pressable');
    return { nodo, estilo: estilos.at(-1) };
  };
  return { montar };
}

await prueba('sin tocar, el estilo animado va vacío', () => {
  assert.deepEqual(mundoCon(false).montar().estilo(), {});
});

await prueba('al presionar se encoge y al soltar vuelve a su tamaño', () => {
  const { nodo, estilo } = mundoCon(false).montar();
  nodo.props.onPressIn({});
  const abajo = estilo().transform;
  assert.ok(abajo[1].scale < 1, 'no se encogió');
  nodo.props.onPressOut({});
  assert.deepEqual(estilo(), { transform: [{ translateX: 0 }, { scale: 1 }] });
});

await prueba('acertar pulsa y fallar sacude, aunque nadie lo haya presionado', () => {
  assert.ok(mundoCon(false).montar({ resultado: 'acierto' }).estilo().transform[1].scale > 1);
  assert.notEqual(mundoCon(false).montar({ resultado: 'fallo' }).estilo().transform[0].translateX, 0);
});

await prueba('con «reducir movimiento» nunca se mueve', () => {
  const { nodo, estilo } = mundoCon(true).montar({ resultado: 'acierto' });
  nodo.props.onPressIn({});
  assert.deepEqual(estilo(), {});
});

await prueba('150 botones hacen una sola consulta y un solo oyente de «reducir movimiento»', async () => {
  const s = { consultas: 0, oyentes: 0, cambiar: null };
  const suscripciones = [];
  const react = { useSyncExternalStore: (suscribir, leer) => {
    suscripciones.push(suscribir(() => {}));
    return leer();
  } };
  const mundo = crearMundo({
    react,
    'react-native': {
      AccessibilityInfo: {
        isReduceMotionEnabled: async () => (s.consultas++, true),
        addEventListener: (_, f) => ((s.oyentes++, (s.cambiar = f)), { remove: () => s.oyentes-- }),
      },
    },
  });
  const { useMovimientoReducido } = mundo.cargar('src/shared/hooks/useMovimientoReducido.ts');
  for (let i = 0; i < 150; i++) useMovimientoReducido();
  assert.deepEqual([s.consultas, s.oyentes], [1, 1]);
  await Promise.resolve();
  assert.equal(useMovimientoReducido(), true, 'llega la respuesta del sistema');
  s.cambiar(false);
  assert.equal(useMovimientoReducido(), false, 'cambia en caliente');
  for (const quitar of suscripciones) quitar();
  assert.equal(s.oyentes, 0, 'el último se lleva el oyente');
});

console.log(`\ncheck:boton-reposo: ${total} pruebas ok`);
