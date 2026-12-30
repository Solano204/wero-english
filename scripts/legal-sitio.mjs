/**
 * Las páginas de `wero-legal` (el sitio que ven Google Play y Google Cloud) salen de docs/*.md,
 * igual que los textos de la app: el cuerpo es el de docs/web/*.html, que escribe legal.mjs,
 * puesto en el diseño del sitio. La portada del sitio no se toca.
 *
 *   npm run legal:generar      escribe la app, docs/web y wero-legal
 *   npm run check:legal-sitio  falla si las páginas del borrador no dicen lo mismo
 *
 * Solo trabaja con el repo vecino en la rama del borrador: `main` es lo publicado y no se escribe.
 */
import fs from 'node:fs';
import path from 'node:path';

const SITIO = path.resolve(process.cwd(), '../wero-legal');
const RAMA = 'privacidad-borrador';
const PAGINAS = [
  { web: 'privacidad', ruta: 'privacidad', nombre: 'Aviso de privacidad', descripcion: 'Cómo trata tus datos la app Wero.', indice: true },
  { web: 'terminos', ruta: 'terminos', nombre: 'Términos y condiciones', descripcion: 'Condiciones de uso de la app Wero.', indice: true },
  { web: 'eliminar-cuenta', ruta: 'borrar-cuenta', nombre: 'Borrar cuenta y datos', descripcion: 'Cómo eliminar tu cuenta y toda tu información de la app Wero.', indice: false },
];
const slug = (html) => html.replace(/<[^>]+>/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function pagina({ web, ruta, nombre, descripcion, indice }) {
  const archivo = `docs/web/${web}.html`;
  const cuerpo = /(<h1>[\s\S]*?)\n\s*<nav>/.exec(fs.readFileSync(archivo, 'utf8'))?.[1];
  if (!cuerpo) throw new Error(`${archivo}: no encuentro el texto entre el título y la navegación`);
  const secciones = [];
  const conIds = cuerpo
    .replace(/<h2>(.*?)<\/h2>/g, (_, h) => (secciones.push([slug(h), h]), `<h2 id="${slug(h)}">${h}</h2>`))
    .replace(/<strong>([\w.]+@[\w.]+)<\/strong>/g, '<strong><a href="mailto:$1">$1</a></strong>');
  if (new Set(secciones.map(([id]) => id)).size !== secciones.length) throw new Error(`${archivo}: dos secciones con el mismo nombre`);
  const lista = `\n<nav class="indice" aria-label="Contenido">\n<p>Contenido</p>\n<ol>\n${secciones.map(([id, h]) => `  <li><a href="#${id}">${h}</a></li>`).join('\n')}\n</ol>\n</nav>`;
  const texto = indice ? conIds.replace(/<p class="fecha">.*?<\/p>/, (f) => f + lista) : conIds;
  return `<!doctype html>
<!-- Generado desde los textos de la app (scripts/legal-sitio.mjs de wero-app). No se edita a mano. -->
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${nombre} · Wero</title>
  <meta name="description" content="${descripcion}">
  <meta name="theme-color" content="#0A0C10">
  <link rel="stylesheet" href="../assets/styles.css">
</head>
<body>
  <a class="salto" href="#contenido">Saltar al contenido</a>
  <header class="barra">
    <div class="barra__interior">
      <a href="../"><span>Wero</span></a>
    </div>
  </header>

  <main id="contenido" class="documento">
${texto}
  </main>

  <footer class="pie">
    <div class="pie__interior">
      <nav aria-label="Información legal">
${PAGINAS.map((p) => `        <a href="../${p.ruta}/"${p.ruta === ruta ? ' aria-current="page"' : ''}>${p.nombre}</a>`).join('\n')}
      </nav>
      <span class="pie__copy">© 2026 Wero</span>
    </div>
  </footer>
</body>
</html>
`;
}

const paginas = PAGINAS.map((p) => [`${p.ruta}/index.html`, pagina(p)]);
const cabeza = path.join(SITIO, '.git/HEAD');
const rama = fs.existsSync(cabeza) ? fs.readFileSync(cabeza, 'utf8').trim().replace('ref: refs/heads/', '') : null;
const soloRevisar = process.argv.includes('--check');

if (rama !== RAMA) {
  console.log(`wero-legal: ${rama ? `está en «${rama}», no en «${RAMA}»` : 'no está junto a este repo'}. No se ${soloRevisar ? 'revisó' : 'escribió'}.`);
  process.exit(0);
}
const leerSitio = (rel) => (fs.existsSync(path.join(SITIO, rel)) ? fs.readFileSync(path.join(SITIO, rel), 'utf8').replace(/\r\n/g, '\n') : null);
const distintas = paginas.filter(([rel, html]) => leerSitio(rel) !== html);
if (soloRevisar) {
  for (const [rel] of distintas) console.log(`  ✗ wero-legal/${rel} no dice lo mismo que docs/*.md: corre npm run legal:generar`);
  console.log(`revisadas: ${paginas.length} páginas de wero-legal`);
  process.exit(distintas.length ? 1 : 0);
}
for (const [rel, html] of distintas) fs.writeFileSync(path.join(SITIO, rel), html);
console.log(`wero-legal: ${distintas.length} páginas escritas`);
