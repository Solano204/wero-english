/**
 * Escribe los derivados de assets/data (ver scripts/lib/derivados.mjs):
 *     npm run build:derivados
 */
import fs from 'node:fs';
import path from 'node:path';
import { RUTA_CAZALA, RUTA_DB, RUTA_RESUMEN, construirDb, textoCazala, textoResumen } from './lib/derivados.mjs';

const [mayor, menor] = process.versions.node.split('.').map(Number);
if (mayor < 22 || (mayor === 22 && menor < 13)) {
  console.error(`build:derivados necesita Node >=22.13.0 (tienes ${process.versions.node}). Usa: nvm use 22.13.0`);
  process.exit(1);
}

const root = process.cwd();
const { entradas, reusada } = await construirDb(root);
fs.writeFileSync(path.join(root, RUTA_RESUMEN), textoResumen(root), 'utf8');
console.log(`${RUTA_RESUMEN} generado`);
fs.writeFileSync(path.join(root, RUTA_CAZALA), textoCazala(root), 'utf8');
console.log(`${RUTA_CAZALA} generado`);
const kb = (fs.statSync(path.join(root, RUTA_DB)).size / 1024).toFixed(0);
console.log(
  reusada
    ? `${RUTA_DB} al día (${entradas} entradas, ${kb} KB): catalogo.json no cambió, se usa la de Git (Node ${process.versions.node} no tiene node:sqlite)`
    : `${RUTA_DB} generado (${entradas} entradas, ${kb} KB)`,
);
