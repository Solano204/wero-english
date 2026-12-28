/**
 * Arma assets/data/clips.json (lo que lee la pantalla Clips) con los JSON de subtítulos de YouTube.
 *
 *   npm run build:clips                       # lee ~/Downloads/WERO-SHADOWING/shadowing
 *   npm run build:clips -- <carpeta>          # u otra carpeta
 *
 * Los clips con `revisar: true` no entran: su inglés está mal transcrito. Al corregirlos en el origen se vuelve a
 * correr. Aquí se pone `limpio` (scripts/lib/groserias.mjs) y se reporta cuántos esconde el Modo Limpio.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { clipLimpio, groseriasDeClip, RETIRADOS } from './lib/groserias.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const origen = process.argv[2] ?? path.join(os.homedir(), 'Downloads/WERO-SHADOWING/shadowing');

function validar(clip) {
  assert.match(clip.video, /^[\w-]{11}$/, `${clip.id}: id de video inválido`);
  assert.ok(clip.titulo, `${clip.id}: sin título`);
  assert.ok(clip.inicio >= 0 && clip.fin > clip.inicio, `${clip.id}: inicio y fin inválidos`);
  assert.ok(clip.lineas.length > 0, `${clip.id}: sin líneas`);
  clip.lineas.forEach((l, i) => {
    assert.ok(l.en.trim() && l.es.trim(), `${clip.id}: línea ${i} sin texto`);
    assert.ok(l.t >= clip.inicio && l.t < clip.fin, `${clip.id}: línea ${i} fuera del clip`);
    assert.ok(i === 0 || l.t > clip.lineas[i - 1].t, `${clip.id}: línea ${i} en desorden`);
  });
}

const crudos = fs
  .readdirSync(origen)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => {
    const { video, clips } = JSON.parse(fs.readFileSync(path.join(origen, f), 'utf8'));
    return clips.map((c) => ({ ...c, video }));
  });

const clips = crudos
  .filter((c) => c.revisar === false && !RETIRADOS.has(c.id))
  .map((c) => ({
    id: c.id,
    video: c.video,
    titulo: c.titulo,
    pelicula: c.pelicula,
    inicio: c.inicio,
    fin: c.fin,
    animado: c.animado,
    limpio: clipLimpio(c),
    lineas: c.lineas.map(({ t, en, es }) => ({ t, en, es: es.replace('Pinche suéter', 'Suéter tonto') })),
  }));

assert.ok(clips.length > 0, `no hay clips en ${origen}`);
assert.equal(new Set(clips.map((c) => c.id)).size, clips.length, 'hay ids repetidos');
clips.forEach(validar);

fs.writeFileSync(path.join(ROOT, 'assets/data/clips.json'), `${JSON.stringify(clips)}\n`);

const sucios = clips.filter((c) => !c.limpio);
const porPelicula = Map.groupBy ? Map.groupBy(sucios, (c) => c.pelicula || '(sin nombre)') : new Map();
console.log(`clips.json: ${clips.length} de ${crudos.length} (${crudos.length - clips.length} por revisar o retirados)`);
console.log(`Modo Limpio esconde ${sucios.length}:`);
for (const [pelicula, lista] of [...porPelicula].sort((a, b) => b[1].length - a[1].length)) {
  const palabras = [...new Set(lista.flatMap((c) => groseriasDeClip(c)))].join(', ');
  console.log(`  ${String(lista.length).padStart(2)}  ${pelicula}: ${palabras}`);
}
