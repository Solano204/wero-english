/**
 * El perro del APK es el bulldog: npm run check:perro
 *
 * assets/img no está en git: copiarla de un respaldo viejo regresaría al golden sin que nadie lo note.
 * scripts/golden-retirado.txt trae el md5 de sus 162 imágenes.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leer } from './lib/importarTs.mjs';

const golden = new Set(leer('scripts/golden-retirado.txt').split(/\s+/).filter(Boolean));
const IMG = path.join(ROOT, 'assets/img');
const imagenes = fs.readdirSync(IMG, { recursive: true }).map(String).filter((f) => f.endsWith('.webp'));
const viejas = imagenes.filter((f) => golden.has(createHash('md5').update(fs.readFileSync(path.join(IMG, f))).digest('hex')));

assert.equal(golden.size, 162);
assert.ok(imagenes.length > 100, 'no hay imágenes en assets/img');
assert.deepEqual(viejas, [], 'imágenes del golden en assets/img: tráelas de R2');
console.log(`check-perro: ${imagenes.length} imágenes en el APK, ninguna del golden`);
