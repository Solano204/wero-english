/**
 * check:arbol-por-tag — nothing in src/ may reach a native view through its numeric tag.
 *
 * On the new architecture every tag-based call (`findNodeHandle` + `AccessibilityInfo.setAccessibilityFocus`,
 * `UIManager.measure`, `UIManager.dispatchViewManagerCommand`…) ends in `findShadowNodeByTag_DEPRECATED`, which walks
 * the whole shadow tree and races with concurrent commits: SIGSEGV in release (23 dic, opening the consent sheet).
 * The instance-based APIs (`ref.measure`, `AccessibilityInfo.sendAccessibilityEvent(ref, 'focus')`) never search.
 *
 * Reads the syntax tree, not the text: an alias, a namespace import or a require() are caught the same way.
 *
 *   npm run check:arbol-por-tag            scans src/
 *   node scripts/check-arbol-por-tag.mjs <dir>   scans another folder (used to break it on purpose)
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const ROOT = path.resolve(import.meta.dirname, '..');
const DIR = path.resolve(process.argv[2] ?? path.join(ROOT, 'src'));

/** Exports of react-native that only work with a tag. */
const PROHIBIDO_DE_RN = new Set(['findNodeHandle', 'UIManager']);
/** Members that take a tag whatever object they hang from. */
const MIEMBRO_PROHIBIDO = new Set(['findNodeHandle', 'setAccessibilityFocus', 'findShadowNodeByTag_DEPRECATED']);

function archivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) return archivos(p);
    return /\.(tsx?|jsx?)$/.test(f.name) && !f.name.endsWith('.d.ts') ? [p] : [];
  });
}

const nombreDe = (n) => (n.type === 'Identifier' ? n.name : n.type === 'StringLiteral' ? n.value : null);

function hallazgos(file) {
  const ast = parser.parse(fs.readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  const out = [];
  const anotar = (node, que) => out.push(`${path.relative(ROOT, file)}:${node.loc.start.line}  ${que}`);
  /** Local names bound to the whole react-native module. */
  const espacios = new Set();
  const esRequireRN = (n) =>
    n?.type === 'CallExpression' && n.callee.name === 'require' && n.arguments[0]?.value === 'react-native';

  traverse(ast, {
    ImportDeclaration({ node }) {
      if (node.source.value !== 'react-native') return;
      for (const s of node.specifiers) {
        if (s.type === 'ImportSpecifier') {
          const importado = nombreDe(s.imported);
          if (PROHIBIDO_DE_RN.has(importado)) anotar(s, `importa ${importado} de react-native`);
        } else espacios.add(s.local.name);
      }
    },
    ObjectPattern({ node }) {
      for (const p of node.properties) {
        const clave = p.type === 'ObjectProperty' ? nombreDe(p.key) : null;
        if (MIEMBRO_PROHIBIDO.has(clave)) anotar(p, `desestructura ${clave}`);
      }
    },
    VariableDeclarator({ node }) {
      if (!esRequireRN(node.init)) return;
      if (node.id.type === 'Identifier') espacios.add(node.id.name);
      if (node.id.type !== 'ObjectPattern') return;
      for (const p of node.id.properties) {
        const clave = p.type === 'ObjectProperty' ? nombreDe(p.key) : null;
        if (PROHIBIDO_DE_RN.has(clave)) anotar(p, `saca ${clave} de require('react-native')`);
      }
    },
    MemberExpression({ node }) {
      const miembro = node.computed ? (node.property.type === 'StringLiteral' ? node.property.value : null) : node.property.name;
      if (MIEMBRO_PROHIBIDO.has(miembro)) anotar(node, `usa .${miembro}`);
      const deRN = (node.object.type === 'Identifier' && espacios.has(node.object.name)) || esRequireRN(node.object);
      if (deRN && PROHIBIDO_DE_RN.has(miembro)) anotar(node, `usa ${miembro} de react-native`);
    },
  });
  return out;
}

const lista = archivos(DIR);
const todos = [...new Set(lista.flatMap(hallazgos))];
if (todos.length) {
  console.error(`check:arbol-por-tag — ${todos.length} uso(s) de una vista por su tag:\n`);
  for (const h of todos) console.error(`  ${h}`);
  console.error('\nUsa la instancia: ref.measure(...), AccessibilityInfo.sendAccessibilityEvent(ref, \'focus\').');
  process.exit(1);
}
console.log(`check:arbol-por-tag OK (${lista.length} archivos, ninguno llega a una vista por su tag)`);
