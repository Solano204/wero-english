/**
 * Una frase retirada no se abre desde una nota vieja: npm run check:nota-retirada
 *
 * Con el catálogo real y el detalle de nota real: sin su texto, sin audio, sin «Ver la frase» y sin «Mi mazo». La nota
 * de la persona se queda igual.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT } from './lib/importarTs.mjs';
import { crearMundo } from './lib/montar.mjs';

const catalogo = new DatabaseSync(path.join(ROOT, 'assets/data/catalogo.db'), { readOnly: true });
const una = (retirada) => catalogo.prepare('SELECT id, phrase, spanish_main FROM entrada WHERE revisar = ? AND audio_en IS NOT NULL AND is_canonical = 1 LIMIT 1').get(retirada);
const RETIRADA = una(1);
const ACTIVA = una(0);

const notaDe = (f) => ({ id: 1, tipo: 'frase', titulo: 'Mi título', texto: 'Lo que escribí', etiquetas: [], fijada: false, editada_en: 0, origen: { tipo: 'frase', id: String(f.id), en: f.phrase, es: f.spanish_main } });

async function abrir(frase) {
  let detalle;
  const mundo = crearMundo({
    '@react-navigation/native': { useNavigation: () => ({}), useRoute: () => ({ params: { id: 1 } }) },
    'src/data/cliente.ts': { getDb: async () => ({ getFirstAsync: async (sql, p) => catalogo.prepare(sql).get(...p) ?? null, getAllAsync: async () => [] }) },
    'src/data/clips.ts': { todosLosClips: () => [] },
    'src/data/contenido.ts': { loadContent: () => ({}) },
    'src/data/repos/misNotas.ts': { getNota: async () => notaDe(frase) },
    'src/data/repos/tarjetas.ts': { isFavorite: async () => true },
    'src/estado/useAuthStore.ts': { useAuthStore: (f) => f({ user: { id: 1 } }) },
    'src/estado/useSettingsStore.ts': { useSettingsStore: {} },
    'src/services/fallas.ts': { registrarFalla() {} },
    'src/shared/hooks/useCarga.ts': { useCarga: (leer) => { detalle = leer(); return { datos: null }; } },
    'src/shared/hooks/useCortarAudioAlSalir.ts': { useCortarAudioAlSalir() {} },
  });
  const { useNota } = mundo.cargar('src/features/notas/hooks/useNota.ts');
  mundo.montar(mundo.jsx(() => (useNota(), null), {}));
  return detalle;
}

const activa = await abrir(ACTIVA);
assert.equal(activa.entry.id, ACTIVA.id);
assert.ok(activa.audio && activa.abrible && activa.nota.origen.en === ACTIVA.phrase);
console.log('  ok  una frase que sigue se abre con su audio');

const retirada = await abrir(RETIRADA);
assert.equal(retirada.entry, null, 'la ficha de la retirada se abre');
assert.equal(retirada.audio, null);
assert.equal(retirada.abrible, false);
assert.ok(!JSON.stringify(retirada).includes(RETIRADA.phrase), 'la nota todavía enseña la frase');
assert.equal(retirada.nota.texto, 'Lo que escribí');
console.log('  ok  una retirada no se abre ni se ve, y lo que la persona escribió se queda');
console.log('check-nota-retirada: 2 pruebas en verde');
