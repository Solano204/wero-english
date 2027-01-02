/**
 * Los anuncios del plan gratis, con un AdMob de mentira:
 *
 *   npm run check:publicidad
 *
 *  - apagados no arrancan nada; con un plan de paga tampoco;
 *  - pantalla completa: a lo más uno cada 5 minutos, y siempre se sigue a donde iba la persona;
 *  - el premio son 30 minutos sin ningún anuncio, solo si se vio entero;
 *  - nunca en Hablar con Wero, los clips, la entrada, Planes, Ajustes ni los textos legales.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importarTs, leer, ROOT } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const vaciar = () => new Promise((r) => setTimeout(r, 0));

const { ANUNCIOS } = await importarTs('src/config/anuncios.ts');
const MIN = 60_000;
const INICIO = 1_800_000_000_000;
const ahoraReal = Date.now;
let ahora = INICIO;
Date.now = () => ahora;

/** The real service with ads on or off. `disco`: what the phone keeps. */
async function servicio({ activos = true, disco = {} } = {}) {
  globalThis.__disco = disco;
  const s = await importarTs('src/services/anuncios.ts', {
    [`src/config/monetizacion.ts`]: `export const ANUNCIOS_ACTIVOS = ${activos}; /* ${Math.random()} */`,
    '@react-native-async-storage/async-storage': `const d = globalThis.__disco; export default { getItem: async (k) => d[k] ?? null, setItem: async (k, v) => { d[k] = v; } };`,
  });
  return s;
}
function adMob({ consiente = true, cierra = true, truena = false } = {}) {
  const m = { pasos: [] };
  m.p = {
    iniciar: async () => (m.pasos.push('iniciar'), consiente),
    precargar: () => m.pasos.push('precargar'),
    biblioteca: () => 'biblioteca',
    tomarNativo: () => 'tarjeta',
    pantalla: async () => { m.pasos.push('pantalla'); if (truena) throw new Error('x'); return cierra; },
    premioListo: () => true,
    premio: async () => { m.pasos.push('premio'); if (truena) throw new Error('x'); return cierra; },
  };
  return m;
}
const gratis = async () => false;

await prueba('con la bandera apagada nada arranca ni se pregunta; cobrar sigue apagado', async () => {
  assert.match(leer('src/config/monetizacion.ts'), /export const COBROS_ACTIVOS = false as boolean;/);
  const s = await servicio({ activos: false });
  const m = adMob();
  let pregunto = false;
  await s.prepararAnuncios(async () => (pregunto = true, false), m.p);
  assert.deepEqual([m.pasos, pregunto, s.hayAnuncios(), s.biblioteca(), s.tomarNativo(), s.premioListo()], [[], false, false, null, null, false]);
  let siguio = 0;
  s.entreActividades(() => siguio++);
  assert.equal(siguio, 1, 'sin anuncios se sigue en el mismo toque');
});

await prueba('quien tiene plan de paga nunca carga un anuncio, ni quien no dio su permiso, ni quien ya salió', async () => {
  const s = await servicio();
  const pagado = adMob();
  await s.prepararAnuncios(async () => true, pagado.p);
  assert.deepEqual([pagado.pasos, s.hayAnuncios()], [[], false]);
  const sinPermiso = adMob({ consiente: false });
  await s.prepararAnuncios(gratis, sinPermiso.p);
  assert.deepEqual([sinPermiso.pasos, s.hayAnuncios()], [['iniciar'], false]);
  const tarde = adMob();
  const enCamino = s.prepararAnuncios(async () => (s.quitarAnuncios(), false), tarde.p);
  await enCamino;
  assert.deepEqual([tarde.pasos, s.hayAnuncios()], [[], false]);
  const saliendo = adMob();
  saliendo.p.iniciar = async () => (s.quitarAnuncios(), true);
  await s.prepararAnuncios(gratis, saliendo.p);
  assert.deepEqual([saliendo.pasos, s.hayAnuncios()], [[], false], 'salió mientras se le pedía permiso');
  await s.prepararAnuncios(gratis, adMob().p);
  assert.equal(s.hayAnuncios(), true);
  s.quitarAnuncios();
  assert.deepEqual([s.hayAnuncios(), s.tomarNativo()], [false, null], 'al comprar un plan se van en ese momento');
});

// 1 ene 2027 (OK de Javier): the 5 minutes count only time with the app on screen, never with it closed or while talking
// with Wero (Hablar con Wero and Practica una palabra), and they survive closing and opening the app.
await prueba('pantalla completa: uno cada 5 minutos de uso en pantalla, sin contar la app cerrada ni la voz; y siempre se sigue', async () => {
  const disco = {};
  const s = await servicio({ disco });
  const m = adMob();
  await s.prepararAnuncios(gratis, m.p);
  let siguio = 0;
  const salir = async (x) => { x.entreActividades(() => siguio++); await vaciar(); };
  const veces = (x) => x.pasos.filter((p) => p === 'pantalla').length;
  await salir(s);
  assert.equal(veces(m), 0, 'al empezar a usar la app no sale uno');
  ahora += 5 * MIN - 1;
  await salir(s);
  assert.equal(veces(m), 0, 'antes de 5 minutos de uso');
  ahora += 1;
  await salir(s);
  await salir(s);
  assert.deepEqual([veces(m), siguio], [1, 4]);
  for (const motivo of ['fondo', 'voz']) {
    s.pausarUso(motivo);
    ahora += 30 * MIN;
    s.reanudarUso(motivo);
    await salir(s);
    assert.equal(veces(m), 1, `el tiempo en ${motivo} contó`);
  }
  ahora += 3 * MIN;
  s.pausarUso('fondo');
  const otra = await servicio({ disco });
  const m2 = adMob();
  await otra.prepararAnuncios(gratis, m2.p);
  ahora += 2 * MIN;
  await salir(otra);
  assert.equal(veces(m2), 1, 'lo usado antes de cerrar la app se pierde');
  // Not loaded, or it breaks: the person goes on, and that does not count as having seen one.
  for (const como of [{ cierra: false }, { truena: true }]) {
    const z = await servicio();
    const mal = adMob(como);
    await z.prepararAnuncios(gratis, mal.p);
    ahora += 5 * MIN;
    await salir(z);
    await salir(z);
    assert.equal(veces(mal), 2);
  }
  assert.equal(siguio, 11);
});

await prueba('dos toques seguidos no navegan dos veces, y si Google nunca avisa que cerró, otro toque sí sigue', async () => {
  const s = await servicio();
  const m = adMob();
  let cerrar;
  m.p.pantalla = () => new Promise((r) => (cerrar = r));
  await s.prepararAnuncios(gratis, m.p);
  ahora += 5 * MIN;
  let siguio = 0;
  const toque = () => s.entreActividades(() => siguio++);
  toque();
  toque();
  assert.equal(siguio, 0, 'espera a que se cierre');
  cerrar(true);
  await vaciar();
  assert.equal(siguio, 1);
  ahora += 5 * MIN;
  toque();
  ahora += 3_000;
  toque();
  assert.equal(siguio, 2, 'no se queda atorado');
  cerrar(true);
  await vaciar();
  assert.equal(siguio, 2, 'el aviso tardío ya no navega');
});

await prueba('el premio: 30 minutos sin ningún anuncio, solo si se vio entero', async () => {
  const disco = {};
  const s = await servicio({ disco });
  let avisos = 0;
  s.suscribirse(() => avisos++);
  await s.prepararAnuncios(gratis, adMob().p);
  assert.equal(await s.verPremio(), true);
  assert.deepEqual([avisos, s.hayAnuncios(), s.premioListo()], [2, false, false]);
  let siguio = 0;
  s.entreActividades(() => siguio++);
  assert.equal(siguio, 1);
  ahora += 30 * MIN - 1;
  const otra = await servicio({ disco });
  await otra.prepararAnuncios(gratis, adMob().p);
  assert.equal(otra.hayAnuncios(), false, 'sigue al volver a abrir la app');
  ahora += 1;
  assert.equal(otra.hayAnuncios(), true);
  for (const como of [{ cierra: false }, { truena: true }]) {
    const z = await servicio();
    await z.prepararAnuncios(gratis, adMob(como).p);
    assert.equal(await z.verPremio(), false);
    assert.equal(z.hayAnuncios(), true);
  }
});

await prueba('un reloj movido o un dato roto no dan una pausa eterna ni quitan los anuncios para siempre', async () => {
  const d = await importarTs('src/domain/anuncios.ts');
  assert.equal(d.enPausa({ sinHasta: INICIO + 365 * 24 * 60 * MIN, ultimoPantalla: 0 }, INICIO, 30 * MIN), false);
  assert.deepEqual([d.tocaPantalla(5 * MIN, 5 * MIN), d.tocaPantalla(5 * MIN - 1, 5 * MIN), d.leerMarcas('{"usoMs":-9999999}').usoMs], [true, false, 0]);
  for (const roto of [null, '', '{', 'null', '[]', '{"sinHasta":"mañana"}']) assert.deepEqual(d.leerMarcas(roto), { sinHasta: 0, ultimoPantalla: 0, usoMs: 0 });
});

/** The real provider, with Google's library made up. Events are fired by hand. */
async function proveedor({ canRequestAds = true, form = async () => {} } = {}) {
  const g = { hechos: [], consent: 0, inicios: 0, nativos: 0 };
  const lleno = (tipo) => ({ createForAdRequest: (unidad) => { const ad = { tipo, unidad, vivo: true, load: () => g.hechos.push(`carga ${tipo}`), show: async () => g.hechos.push(`enseña ${tipo}`), destroy: () => (ad.vivo = false), addAdEventsListener: (f) => (ad.pasa = (type) => f({ type })) }; g[tipo] = ad; return ad; } });
  globalThis.__google = {
    default: () => ({ setRequestConfiguration: async (c) => (g.config = c), initialize: async () => g.inicios++ }),
    AdsConsent: { gatherConsent: async () => (g.consent++, form()), getConsentInfo: async () => ({ canRequestAds }) },
    AdEventType: { LOADED: 'loaded', OPENED: 'opened', CLOSED: 'closed', ERROR: 'error' },
    RewardedAdEventType: { LOADED: 'rewarded_loaded', EARNED_REWARD: 'premio' },
    MaxAdContentRating: { PG: 'PG' },
    InterstitialAd: lleno('pantalla'),
    RewardedAd: lleno('premio'),
    NativeAd: { createForAdRequest: async (unidad) => ({ n: ++g.nativos, unidad, destroy: () => g.hechos.push('suelta tarjeta') }) },
  };
  const { admob } = await importarTs('src/services/admob.ts', { 'react-native-google-mobile-ads': `const g = globalThis.__google; export default g.default; export const { AdsConsent, AdEventType, RewardedAdEventType, MaxAdContentRating, InterstitialAd, RewardedAd, NativeAd } = g; /* ${Math.random()} */` });
  return { g, admob };
}

await prueba('AdMob: primero el permiso, luego arranca una sola vez; sin permiso no arranca y lo vuelve a intentar', async () => {
  const { g, admob } = await proveedor();
  assert.deepEqual([await admob.iniciar(), await admob.iniciar()], [true, true]);
  assert.deepEqual([g.consent, g.inicios, g.config], [1, 1, { maxAdContentRating: 'PG' }]);
  const no = await proveedor({ canRequestAds: false });
  assert.deepEqual([await no.admob.iniciar(), await no.admob.iniciar(), no.g.consent, no.g.inicios], [false, false, 2, 0]);
  const sinRed = await proveedor({ form: async () => { throw new Error('sin red'); } });
  assert.equal(await sinRed.admob.iniciar(), true, 'vale lo que contestó antes');
});

await prueba('AdMob: el premio cuenta solo si se ganó, y uno viejo se cambia por otro', async () => {
  const { g, admob } = await proveedor();
  await admob.iniciar();
  admob.precargar();
  admob.precargar();
  assert.deepEqual(g.hechos, ['carga pantalla', 'carga premio'], 'no pide dos veces lo mismo');
  assert.deepEqual([g.pantalla.unidad, g.premio.unidad], [ANUNCIOS.unidades.pantalla, ANUNCIOS.unidades.premio]);
  assert.equal(await admob.pantalla(), false, 'sin cargar no espera');
  g.premio.pasa('rewarded_loaded');
  assert.equal(admob.premioListo(), true);
  let r = admob.premio();
  g.premio.pasa('closed');
  assert.equal(await r, false, 'lo cerró antes');
  admob.precargar();
  g.premio.pasa('rewarded_loaded');
  r = admob.premio();
  g.premio.pasa('premio');
  g.premio.pasa('closed');
  assert.equal(await r, true);
  g.pantalla.pasa('loaded');
  r = admob.pantalla();
  g.pantalla.pasa('opened');
  g.pantalla.pasa('closed');
  assert.equal(await r, true);
  admob.precargar();
  g.pantalla.pasa('loaded');
  const viejo = g.pantalla;
  ahora += 56 * MIN;
  assert.equal(await admob.pantalla(), false);
  admob.precargar();
  assert.ok(!viejo.vivo && g.pantalla !== viejo);
  g.pantalla.pasa('error');
  admob.precargar();
  assert.notEqual(g.hechos.at(-1), undefined);
});

await prueba('AdMob: cada tarjeta se usa una vez', async () => {
  const { g, admob } = await proveedor();
  await admob.iniciar();
  assert.equal(admob.tomarNativo(), null);
  admob.precargar();
  await vaciar();
  assert.equal(admob.tomarNativo().unidad, ANUNCIOS.unidades.nativo);
  assert.equal(admob.tomarNativo(), null);
  admob.precargar();
  await vaciar();
  ahora += 56 * MIN;
  assert.equal(admob.tomarNativo(), null);
  admob.precargar();
  await vaciar();
  assert.deepEqual([admob.tomarNativo().n, g.hechos.filter((h) => h === 'suelta tarjeta').length], [3, 1]);
});

Date.now = ahoraReal;

/** The real pieces of Ads.tsx on a made-up service. */
function piezas({ hay = true, nativo = null, premio = false } = {}) {
  const pasos = [];
  const ads = { suscribirse: () => () => {}, hayAnuncios: () => hay, tomarNativo: () => nativo, premioListo: () => premio, precargar: () => pasos.push('precargar'), verPremio: async () => pasos.push('premio'), biblioteca: () => ({ BannerAd: (p) => m.jsx('Banner', p), BannerAdSize: { BANNER: 'BANNER' }, NativeAdView: (p) => m.jsx('Nativo', p), NativeAsset: ({ children, assetType }) => m.jsx('Parte', { assetType, children }), NativeAssetType: { HEADLINE: 'h', BODY: 'b', CALL_TO_ACTION: 'c' }, NativeMediaView: (p) => m.jsx('Media', p) }) };
  const estado = { vista: true };
  const m = crearMundo({
    'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
    'react-native': { View: 'View', Text: 'Text', Keyboard: { addListener: () => ({ remove() {} }) }, StyleSheet: { create: (x) => x, hairlineWidth: 1 } },
    '@react-navigation/native': { useIsFocused: () => estado.vista },
    'src/services/anuncios.ts': ads,
    'src/shared/navegacion/navigationRef.ts': { navigate: (r) => pasos.push(r) },
    'src/shared/ui/Card.tsx': { Card: (p) => m.jsx('View', p) },
    'src/shared/ui/Confirmacion.tsx': { Confirmacion: ({ visible, titulo, principal, secundaria }) => (visible ? [titulo, ...[principal, secundaria].map((b) => m.jsx('Pressable', { onPress: b.onPress, children: b.label }))] : null) },
    'src/shared/ui/Presionable.tsx': { Presionable: (p) => m.jsx('Pressable', p) },
  });
  const pintar = (cual, props = {}) => {
    const nodos = m.aplanar(m.montar(m.jsx(m.cargar('src/shared/ui/Ads.tsx')[cual], props)));
    return { nodos, textos: nodos.filter((n) => n.texto).map((n) => n.texto), tocar: (t) => nodos.find((n) => n.type === 'Pressable' && m.textoDe(n) === t).props.onPress() };
  };
  return { pasos, estado, pintar };
}
const TARJETA = { advertiser: null, headline: 'Título', body: 'Texto', callToAction: 'Instalar', destroy() {} };

await prueba('todo anuncio dice «Anuncio» y lleva a Planes; sin anuncio no queda ningún hueco', () => {
  for (const cual of ['AnuncioBanner', 'AnuncioNativo']) assert.deepEqual(piezas({ hay: false, nativo: TARJETA }).pintar(cual).nodos, []);
  assert.deepEqual(piezas().pintar('AnuncioNativo').nodos, [], 'sin tarjeta cargada');
  const p = piezas({ nativo: TARJETA, premio: true });
  const banner = p.pintar('AnuncioBanner');
  assert.deepEqual(banner.textos, ['Anuncio', 'Quitar anuncios']);
  assert.equal(banner.nodos.find((n) => n.type === 'Banner').props.unitId, ANUNCIOS.unidades.banner);
  banner.tocar('Quitar anuncios');
  p.estado.vista = false;
  assert.deepEqual(p.pintar('AnuncioBanner').nodos, [], 'debajo de otra pantalla (un clip, por ejemplo) no sigue vivo');
  const nativo = p.pintar('AnuncioNativo', { onPremio: () => p.pasos.push('oferta') });
  for (const t of ['Anuncio', 'Patrocinado', 'Título', 'Texto', 'Instalar', 'Quitar anuncios desde $199 al mes']) assert.ok(nativo.textos.includes(t), t);
  nativo.tocar('Quitar anuncios desde $199 al mes');
  nativo.tocar('Descansar 30 minutos de anuncios');
  const oferta = (visible, q = p) => q.pintar('OfertaPremio', { visible, onCerrar: () => p.pasos.push('cierra') });
  assert.ok(oferta(true).textos.includes('¿30 minutos sin anuncios?'));
  oferta(true).tocar('Ahora no');
  oferta(true).tocar('Ver un anuncio');
  assert.deepEqual(p.pasos.filter((x) => x !== 'precargar'), ['Planes', 'Planes', 'oferta', 'cierra', 'cierra', 'premio']);
  assert.deepEqual([oferta(false).nodos, oferta(true, piezas({ hay: false })).nodos], [[], []]);
  assert.ok(!piezas({ nativo: TARJETA }).pintar('AnuncioNativo').textos.some((t) => t.startsWith('Descansar')), 'sin premio cargado no se ofrece');
});

await prueba('nunca en Hablar con Wero, clips, entrada, Planes, Ajustes ni textos legales; solo donde se decidió', () => {
  const con = [];
  const recorrer = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) recorrer(p); else if (/\.tsx?$/.test(e.name) && /\bAnuncio(Banner|Nativo)\b|\bentreActividades\b|\bverPremio\b/.test(fs.readFileSync(p, 'utf8'))) con.push(path.relative(ROOT, p).split(path.sep).join('/')); } };
  recorrer(path.join(ROOT, 'src'));
  assert.deepEqual(con.sort(), [
    'src/estado/useUnlockStore.ts',
    'src/features/estudio/components/FinDelDia.tsx',
    'src/features/juegos/fin/screens/GameEndScreen.tsx',
    'src/services/anuncios.ts',
    'src/shared/ui/Ads.tsx',
    'src/shared/ui/index.ts',
  ]);
  for (const f of con.filter((x) => x.includes('/features/'))) assert.doesNotMatch(leer(f), /YouTube|Reproductor|features\/clips/, f);
});

await prueba('los candados de antes siguen apagados; comprar un plan quita los anuncios y borrar la cuenta borra sus marcas', () => {
  assert.match(leer('src/config/anuncios.ts'), /MUROS_ACTIVOS = false/);
  assert.match(leer('src/features/planes/hooks/useCobros.ts'), /if \(s\.plan === 'suscrito'\) quitarAnuncios\(\);/);
  assert.match(leer('src/services/cuenta/borrado.ts'), /multiRemove\(\[[^\]]*\bCLAVE_ANUNCIOS\b/);
});

await prueba('la app: la biblioteca no se carga al abrir, el id de la app está, y el de publicidad solo se pide con anuncios', async () => {
  const app = JSON.parse(leer('app.json'));
  assert.match(app['react-native-google-mobile-ads'].android_app_id, /^ca-app-pub-\d{16}~\d{10}$/, 'sin él la app se cierra al abrir');
  const activos = /ANUNCIOS_ACTIVOS = true;/.test(leer('src/config/monetizacion.ts'));
  assert.equal(app.expo.android.blockedPermissions.includes('com.google.android.gms.permission.AD_ID'), !activos);
  // 1 ene 2027 (OK de Javier): the app id is the real one in every build; the full screen unit is real only in release
  // and every unit is Google's test one in development (__DEV__), so testing never touches real ads.
  const dePrueba = (id) => id.startsWith('ca-app-pub-3940256099942544');
  assert.equal(app['react-native-google-mobile-ads'].android_app_id, 'ca-app-pub-4703469984786134~4573741492');
  assert.equal(ANUNCIOS.unidades.pantalla, 'ca-app-pub-4703469984786134/3455412583', 'en release la pantalla completa no es la real');
  const config = leer('src/config/anuncios.ts');
  const dePruebaBloque = config.slice(config.indexOf('const DE_PRUEBA = {'), config.indexOf('};', config.indexOf('const DE_PRUEBA = {')));
  const unidadesDev = [...dePruebaBloque.matchAll(/'(ca-app-pub-[^']+)'/g)].map((m) => m[1]);
  assert.equal(unidadesDev.length, 4);
  assert.ok(unidadesDev.every(dePrueba), 'en desarrollo salen unidades reales');
  assert.match(config, /unidades: enDesarrollo \? DE_PRUEBA : /, 'en desarrollo no se usan las de prueba');
  assert.match(config, /const enDesarrollo = \(globalThis as \{ __DEV__\?: boolean \}\)\.__DEV__ === true;/);
  assert.match(leer('src/services/admob.ts'), /await import\('react-native-google-mobile-ads'\)/);
  assert.doesNotMatch(leer('src/services/admob.ts').replace(/import type [^\n]+/g, ''), /^import .*react-native-google-mobile-ads/m);
});

console.log(`\ncheck:publicidad ${total} pruebas ok`);
