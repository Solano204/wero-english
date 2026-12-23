/**
 * Entrar pide Google (src/domain/sesion.ts, src/estado/useAuthStore.ts):
 *
 *   npm run check:login
 *
 *  - una sesión guardada sin google_sub no vale, sea invitado, cuenta vieja de usuario y contraseña o editada a mano;
 *  - restore() la cierra con esa regla, no con el prefijo invitado_;
 *  - ya no existe ninguna forma de crear un invitado: continuarSinCuenta e invitadoMasReciente se borraron;
 *  - «Borrar mis datos» conserva al mismo usuario, no crea uno sin cuenta.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const ts = createRequire(path.join(ROOT, 'package.json'))('typescript');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const js = ts.transpileModule(leer('src/domain/sesion.ts'), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { sesionValida } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

function archivos(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) archivos(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

prueba('sin google_sub la sesión no vale, se llame como se llame', () => {
  assert.equal(sesionValida({ google_sub: null, username: 'invitado_abc' }), false);
  assert.equal(sesionValida({ google_sub: null, username: 'javier' }), false);
  assert.equal(sesionValida({ google_sub: '1234567890', username: 'google:1234567890' }), true);
});

prueba('restore() cierra la sesión con sesionValida y no con el prefijo invitado_', () => {
  const s = leer('src/estado/useAuthStore.ts');
  const restore = s.slice(s.indexOf('restore: async'), s.indexOf('const perfil = googleVigente'));
  assert.match(restore, /if \(!sesionValida\(user\)\) \{\s*await authService\.signOut\(\);/);
  assert.doesNotMatch(restore, /invitado_/);
});

prueba('no queda ninguna forma de crear o volver a un invitado', () => {
  const src = archivos(path.join(ROOT, 'src')).map((f) => [path.relative(ROOT, f), fs.readFileSync(f, 'utf8')]);
  for (const nombre of ['continuarSinCuenta', 'invitadoMasReciente', 'insertarUsuarioLocal']) {
    const donde = src.filter(([, t]) => t.includes(nombre)).map(([f]) => f);
    assert.deepEqual(donde, [], `${nombre} sigue en ${donde.join(', ')}`);
  }
});

prueba('«Borrar mis datos» conserva al mismo usuario', () => {
  const b = leer('src/services/cuenta/borrado.ts');
  const fn = b.slice(b.indexOf('export async function borrarMisDatos'));
  assert.match(fn, /return usuario;\s*\}/);
  assert.doesNotMatch(fn, /borrarUsuario\(/);
});

// Any new way in, whatever its name, has to save the session; only functions that take a Google profile may do it.
prueba('solo una función con perfil de Google guarda la sesión', () => {
  const a = leer('src/services/cuenta/auth.ts');
  const funciones = [...a.matchAll(/^(?:export )?async function (\w+)\(([^)]*)\)[^{]*\{([\s\S]*?)^\}/gm)];
  const guardan = funciones.filter(([, nombre, , cuerpo]) => nombre !== 'persistSession' && /persistSession\(/.test(cuerpo));
  assert.deepEqual(guardan.map(([, n]) => n).sort(), ['crearCuentaGoogle', 'resolverGoogle', 'vincularGoogle']);
  for (const [, nombre, params] of guardan) assert.match(params, /perfil: PerfilGoogle/, `${nombre} guarda sesión sin perfil de Google`);
  assert.equal(a.match(/AsyncStorage\.setItem\(/g)?.length, 1, 'la sesión se escribe en un solo lugar: persistSession');
});

prueba('ningún otro archivo escribe la sesión', () => {
  const fuera = archivos(path.join(ROOT, 'src'))
    .filter((f) => !f.endsWith(path.join('services', 'cuenta', 'auth.ts')))
    .filter((f) => /SESSION_KEY|setItem\([^)]*wero\.session/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(fuera.map((f) => path.relative(ROOT, f)), []);
});

console.log(`\ncheck:login ${total} pruebas ok`);
