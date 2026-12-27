/**
 * Comprar un plan con Google Play, con una tienda y un Worker de mentira:
 *
 *   npm run check:cobros
 *
 *  - la bandera está apagada, y apagada nada carga la biblioteca de cobros;
 *  - el teléfono nunca decide que algo está pagado: solo el Worker;
 *  - una compra a medias, pendiente, de otra cuenta o sin internet no se pierde ni miente.
 */
import assert from 'node:assert/strict';
import { importarTs, leer } from './lib/importarTs.mjs';
import { crearMundo } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const { VOZ } = await importarTs('src/config/voz.ts');
const dom = await importarTs('src/domain/cobros.ts');
const cobros = await importarTs('src/services/cobros.ts', {
  'src/services/conversacionVoz.ts': 'export const credencialDe = async () => null; export const piezasReales = {};',
  'src/services/sesionVoz.ts': 'export const leerSesionVoz = async () => null;',
  'src/services/tiendaPlay.ts': 'export const tiendaPlay = {};',
});
const PLAN = Object.fromEntries(VOZ.planes.map((p) => [p.id, p]));
const CUENTA = { sub: '123', correo: null };
const SALDO = { plan: 'suscrito', disponibleSeg: 12600, palabraSeg: 12600, reinicioMs: 99, nivel: 'plus', minutosMes: 210, renueva: true };

/** `worker`: what it answers for each purchase token. What is bought ends up in `compradas`, as in the phone. */
function mundo({ compradas = [], worker = {}, quien = { status: 200, cuerpo: { cuenta: 'c1_yo' } }, falla = null, ...cambios } = {}) {
  const m = { pasos: [], compradas: [...compradas] };
  m.piezas = {
    credencial: async () => 'pase',
    credencialCallada: async () => 'pase-callado',
    pedir: async (token, compra) => {
      m.pasos.push(compra ? `worker ${compra}` : 'worker ¿quién?');
      return compra ? (worker[compra] ?? { status: 200, cuerpo: SALDO }) : quien;
    },
    tienda: {
      precios: async (ps) => ps.map((producto) => ({ producto, precio: 'MX$1.00', oferta: `oferta-${producto}` })),
      compradas: async () => m.compradas,
      comprar: async (p) => {
        m.pasos.push(['comprar', p]);
        if (falla) throw falla;
        m.compradas = [{ producto: p.producto, token: 'nueva', pendiente: false, confirmada: false }];
      },
    },
    ...cambios,
  };
  return m;
}
const compra = (producto, token, extra = {}) => ({ producto, token, pendiente: false, confirmada: true, ...extra });

await prueba('la bandera está apagada, y la biblioteca solo se carga al usarla', () => {
  assert.match(leer('src/config/monetizacion.ts'), /export const COBROS_ACTIVOS = false as boolean;/);
  assert.doesNotMatch(leer('src/services/tiendaPlay.ts'), /from 'expo-iap'/);
  assert.match(leer('src/services/tiendaPlay.ts'), /await import\('expo-iap'\)/);
  assert.match(leer('src/app/navegacion/RootNavigator.tsx'), /if \(COBROS_ACTIVOS && sub\) void import\('@\/services\/cobros'\)/);
  assert.match(leer('src/features/planes/hooks/useCobros.ts'), /if \(COBROS_ACTIVOS\) \{\s+void preciosDePlanes/);
  // Only the Worker gives a plan: nothing in the app confirms a purchase by itself.
  assert.doesNotMatch(leer('src/services/cobros.ts') + leer('src/services/tiendaPlay.ts'), /finishTransaction|acknowledge/);
  assert.deepEqual(VOZ.planes.map((p) => p.producto), ['wero_basico', 'wero_plus', 'wero_pro']);
});

await prueba('comprar: primero se sabe de quién es, luego la hoja de Google, y el plan lo da el Worker', async () => {
  const m = mundo();
  assert.deepEqual(await cobros.comprarPlan(CUENTA, PLAN.plus, m.piezas), { ok: true, saldo: SALDO });
  assert.deepEqual(m.pasos, ['worker ¿quién?', ['comprar', { producto: 'wero_plus', oferta: 'oferta-wero_plus', cuenta: 'c1_yo', cambio: null }], 'worker nueva']);
});

await prueba('si el Worker no puede comprobar compras, no se le cobra a nadie', async () => {
  for (const [quien, error] of [
    [{ status: 503, cuerpo: { error: 'sin_cobros' } }, 'no_disponible'],
    [{ status: 401, cuerpo: { error: 'no_autorizado' } }, 'sesion'],
    [{ status: 404, cuerpo: null }, 'red'],
    [{ status: 200, cuerpo: null }, 'red'],
  ]) {
    const m = mundo({ quien });
    assert.deepEqual(await cobros.comprarPlan(CUENTA, PLAN.plus, m.piezas), { ok: false, error });
    assert.deepEqual(m.pasos, ['worker ¿quién?']);
  }
  const sinRed = mundo({ pedir: async () => { throw new Error('red'); } });
  assert.deepEqual(await cobros.comprarPlan(CUENTA, PLAN.plus, sinRed.piezas), { ok: false, error: 'red' });
  assert.deepEqual(sinRed.pasos, []);
  assert.deepEqual(await cobros.comprarPlan(null, PLAN.plus, mundo().piezas), { ok: false, error: 'sesion' });
  assert.deepEqual(await cobros.comprarPlan(CUENTA, PLAN.plus, mundo({ credencial: async () => null }).piezas), { ok: false, error: 'sesion' });
});

await prueba('subir de plan se cobra ahora; bajar espera al siguiente pago; lo que no es de Wero no cuenta', async () => {
  for (const [de, a, modo] of [['wero_basico', 'pro', 'charge-prorated-price'], ['wero_pro', 'basico', 'deferred']]) {
    const m = mundo({ compradas: [compra('otra_app', 'ajena'), compra(de, 'vieja')] });
    await cobros.comprarPlan(CUENTA, PLAN[a], m.piezas);
    assert.deepEqual(m.pasos[1][1].cambio, { producto: de, token: 'vieja', modo });
  }
  assert.equal(dom.cambioDePlan(PLAN.plus, [compra('wero_plus', 'x'), compra('otra_app', 'y'), compra('wero_pro', 'z', { pendiente: true })], VOZ.planes), null);
});

await prueba('cerrar la hoja de Google no avisa nada; pago en efectivo, sin red y tienda caída sí', async () => {
  for (const [code, error] of [['user-cancelled', 'cancelada'], ['pending', 'pendiente'], ['network-error', 'red'], ['billing-unavailable', 'no_disponible'], [undefined, 'no_disponible']]) {
    const m = mundo({ falla: { code } });
    assert.deepEqual(await cobros.comprarPlan(CUENTA, PLAN.plus, m.piezas), { ok: false, error });
    assert.ok(!m.pasos.includes('worker nueva'));
  }
  assert.equal(dom.avisoDeCobro('cancelada'), null);
  for (const e of ['pendiente', 'sin_compras', 'otra_cuenta', 'ya_tiene_plan', 'vencida', 'sesion', 'red', 'no_disponible']) assert.ok(dom.avisoDeCobro(e).length > 20, e);
});

await prueba('«ya la tienes» de Google manda la que hay en vez de fallar', async () => {
  const m = mundo({ falla: { code: 'already-owned' }, compradas: [compra('wero_plus', 'vieja')] });
  assert.equal((await cobros.comprarPlan(CUENTA, PLAN.plus, m.piezas)).ok, true);
  assert.equal(m.pasos.at(-1), 'worker vieja');
});

await prueba('restaurar: manda todas las de Wero hasta que una valga, y dice por qué si ninguna vale', async () => {
  const m = mundo({ compradas: [compra('otra_app', 'ajena'), compra('wero_basico', 'a'), compra('wero_pro', 'b')], worker: { a: { status: 409, cuerpo: { error: 'compra_sin_vigencia' } } } });
  assert.equal((await cobros.restaurarCompras(CUENTA, m.piezas)).ok, true);
  assert.deepEqual(m.pasos, ['worker a', 'worker b']);
  const con = async (respuesta, compradas = [compra('wero_plus', 'a')]) => (await cobros.restaurarCompras(CUENTA, mundo({ compradas, worker: { a: respuesta } }).piezas)).error;
  assert.equal(await con(null, []), 'sin_compras');
  assert.equal(await con(null, [compra('wero_plus', 'a', { pendiente: true })]), 'pendiente');
  assert.equal(await con({ status: 403, cuerpo: { error: 'compra_de_otra_cuenta' } }), 'otra_cuenta');
  assert.equal(await con({ status: 409, cuerpo: { error: 'ya_tiene_plan' } }), 'ya_tiene_plan');
  assert.equal(await con({ status: 503, cuerpo: { error: 'play_no_disponible' } }), 'no_disponible');
  assert.equal(await con({ status: 200, cuerpo: { cualquier: 'cosa' } }), 'red', 'una respuesta rara no da el plan');
});

await prueba('lo que quedó a medias se manda callado, solo si falta confirmar', async () => {
  const m = mundo({ compradas: [compra('wero_basico', 'ya'), compra('wero_plus', 'falta', { confirmada: false })], credencial: () => assert.fail('le preguntó a Google delante de la persona') });
  assert.deepEqual(await cobros.enviarPendientes('123', m.piezas), SALDO);
  assert.deepEqual(m.pasos, ['worker falta']);
  assert.equal(await cobros.enviarPendientes('123', mundo({ credencialCallada: async () => null }).piezas), null);
  assert.equal(await cobros.enviarPendientes('123', mundo({ credencialCallada: async () => { throw new Error('x'); } }).piezas), null);
});

await prueba('los precios son los de Google Play; si no se pueden saber, quedan los de la app', async () => {
  assert.deepEqual(await cobros.preciosDePlanes(mundo().piezas), { wero_basico: 'MX$1.00', wero_plus: 'MX$1.00', wero_pro: 'MX$1.00' });
  assert.deepEqual(await cobros.preciosDePlanes({ tienda: { precios: async () => { throw new Error('x'); } } }), {});
});

await prueba('la pantalla de hablar dice los minutos del plan de cada quien, y si canceló no promete que vuelven', async () => {
  const conv = await importarTs('src/domain/conversacionVoz.ts');
  const min = await importarTs('src/domain/minutosVoz.ts');
  const s = min.conSaldoServidor(min.saldoInicial(VOZ), { ...SALDO, disponibleSeg: 0 });
  assert.equal(conv.textoPlan(s, VOZ), '210 minutos al mes');
  assert.match(conv.textoCierre('sin_minutos', s, VOZ, 0).cuerpo, /^Tus 210 minutos vuelven el /);
  assert.match(conv.textoCierre('sin_minutos', { ...s, renueva: false }, VOZ, 0).cuerpo, /^Cancelaste tu plan y termina el /);
});

/** The real Planes screen, with payments on and off. */
function planes(activos, estado = {}) {
  const idas = [];
  const cualquiera = () => new Proxy(() => cualquiera(), { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : cualquiera()) });
  const m = crearMundo({
    'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
    '@react-navigation/native': { useNavigation: () => ({ goBack: () => {} }) },
    'src/config/monetizacion.ts': { ANUNCIOS_ACTIVOS: false, COBROS_ACTIVOS: activos },
    'src/features/planes/hooks/useCobros.ts': { useCobros: () => ({ precios: {}, miPlan: null, ocupado: false, aviso: null, comprar: (p) => idas.push(p.id), restaurar: () => idas.push('restaurar'), administrar: () => idas.push('administrar'), ...estado }) },
    'src/shared/ui/index.ts': {
      Button: ({ label, onPress, disabled }) => m.jsx('Pressable', { accessibilityLabel: label, disabled: disabled === true, onPress, children: m.jsx('Text', { children: label }) }),
      Presionable: ({ children, ...p }) => m.jsx('Pressable', { ...p, children }),
      Icon: (p) => m.jsx('Icon', p),
      Header: ({ title }) => m.jsx('Text', { children: title }),
      Screen: ({ children, footer }) => m.jsx('Screen', { children: [children, footer] }),
    },
  });
  const { PlanesScreen } = m.cargar('src/features/planes/screens/PlanesScreen.tsx');
  const arbol = m.aplanar(m.montar(m.jsx(PlanesScreen, {})));
  return { idas, textos: arbol.filter((n) => n.texto).map((n) => n.texto).join(' | '), boton: (e) => arbol.find((n) => n.type === 'Pressable' && n.props.accessibilityLabel?.startsWith(e)) };
}

await prueba('Planes: apagado dice «Muy pronto»; prendido se puede comprar, restaurar y administrar', () => {
  const apagado = planes(false);
  assert.equal(apagado.boton('Muy pronto').props.disabled, true);
  for (const b of ['Suscribirme', 'Restaurar', 'Administrar']) assert.equal(apagado.boton(b), undefined);
  const p = planes(true, { precios: { wero_plus: 'MX$349.00' } });
  assert.equal(p.boton('Muy pronto'), undefined);
  p.boton('Suscribirme a Plus').props.onPress();
  p.boton('Restaurar compras').props.onPress();
  assert.deepEqual(p.idas, ['plus', 'restaurar']);
  assert.match(p.textos, /MX\$349\.00 cada mes\. Se renueva solo hasta que lo canceles en Google Play\./);
  const mio = planes(true, { miPlan: 'plus', aviso: 'Listo.' });
  mio.boton('Administrar en Google Play').props.onPress();
  assert.deepEqual(mio.idas, ['administrar']);
  assert.match(mio.textos, /Tu plan/);
  assert.match(mio.textos, /Listo\./);
  assert.equal(planes(true, { miPlan: 'basico' }).boton('Cambiar a Plus') !== undefined, true);
  assert.equal(planes(true, { ocupado: true }).boton('Un momento').props.disabled, true);
});

console.log(`\ncheck:cobros ${total} pruebas ok`);
