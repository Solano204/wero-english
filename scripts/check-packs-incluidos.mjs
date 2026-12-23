/**
 * «Incluido» dice la verdad: un pack sale como incluido si y solo si TODOS sus medios están en el mapa de assets.
 *
 *   npm run check:packs-incluidos
 *
 * Vuelve a calcularlo desde cero con catalogo.json, los índices de src/assets/medios/ y el disco, y lo compara en las
 * dos direcciones con PACKS_INCLUIDOS (src/assets/bundled.ts, lo que lee la app). Si truena: npm run build:assets.
 * También cuida que la bandera no vuelva a escribirse a mano en packs.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leer } from './lib/importarTs.mjs';

const fallas = [];

const dirMapa = path.join(ROOT, 'src/assets/medios');
const enApk = new Set(
  fs.readdirSync(dirMapa).flatMap((f) =>
    [...fs.readFileSync(path.join(dirMapa, f), 'utf8').matchAll(/^ {2}'([^']+)': \d+,$/gm)].map((m) => m[1])
  )
);
if (enApk.size === 0) fallas.push('no se leyó ningún medio de src/assets/medios/: el check ya no entiende el mapa');
for (const r of enApk) if (!fs.existsSync(path.join(ROOT, 'assets', r))) fallas.push(`${r} está en el mapa pero no en disco`);

const declarados = JSON.parse(leer('src/assets/bundled.ts').match(/PACKS_INCLUIDOS: readonly string\[\] = (\[.*\]);/)?.[1] ?? 'null');
if (!declarados) fallas.push('src/assets/bundled.ts no trae PACKS_INCLUIDOS');
const incluidos = new Set(declarados ?? []);

const { packs } = JSON.parse(leer('assets/data/packs.json'));
const frases = JSON.parse(leer('assets/data/catalogo.json')).entries.filter((e) => e.is_canonical && !e.revisar);
let completos = 0;
for (const p of packs) {
  for (const campo of ['empaquetado', 'incluido']) if (campo in p) fallas.push(`${p.id}: «${campo}» escrito a mano en packs.json`);
  const rutas = frases
    .filter((e) => e.pack_final === p.id)
    .flatMap((e) => [e.audio_en, e.audio_en?.replace(/\.mp3$/, '_lento.mp3'), e.audio_es, e.imagen])
    .filter(Boolean);
  const faltan = rutas.filter((r) => !enApk.has(r));
  const completo = rutas.length > 0 && faltan.length === 0;
  if (completo) completos++;
  if (incluidos.has(p.id) && !completo) fallas.push(`${p.id} dice «incluido» y le faltan ${faltan.length} de ${rutas.length} archivos (${faltan[0] ?? 'no tiene frases'})`);
  if (!incluidos.has(p.id) && completo) fallas.push(`${p.id} trae sus ${rutas.length} archivos en el APK y sale como no incluido`);
}
for (const id of incluidos) if (!packs.some((p) => p.id === id)) fallas.push(`PACKS_INCLUIDOS trae ${id}, que no está en packs.json`);

console.log(`check:packs-incluidos · ${packs.length} packs, ${completos} completos en el APK, ${enApk.size} medios en el mapa`);
for (const f of fallas) console.log(`  ${f}`);
if (fallas.length > 0) console.log('\nCorre:  npm run build:assets');
process.exit(fallas.length === 0 ? 0 : 1);
