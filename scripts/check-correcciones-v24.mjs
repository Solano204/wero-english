/**
 * Lo que Javier vio en la versión 23 y no debe volver: npm run check:correcciones-v24
 *
 *  - la tarjeta de un phrasal verb cambia con la forma elegida aunque su animación se corte;
 *  - con internet, mientras una imagen se baja se ve el hueso y no el ícono de Wero; Wero sale solo si no va a llegar
 *    (sin red, sin permiso, falló), y si el permiso o la red llegan después, otra vez el hueso;
 *  - la marca «Voz del teléfono» cabe entre la barra de estado y el título.
 *  - gramática: todas las personas escritas y un botón por forma (la contracción aparte), que suena, se pausa y se
 *    repite desde el inicio.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const caja = (nombre) => (p) => ({ type: nombre, props: p });
const plano = (estilo) => Object.assign({}, ...[estilo].flat(Infinity).filter(Boolean));

await prueba('phrasal: al elegir otra forma la tarjeta cambia aunque la animación se corte', () => {
  const valor = (inicial) => { let v = inicial; return { get: () => v, set: (n) => void (v = n) }; };
  const mundo = crearMundo({
    'react-native-reanimated': {
      __esModule: true, default: { View: 'View', Text: 'Text', createAnimatedComponent: (c) => c }, Easing: cualquiera(), Keyframe: class {},
      useSharedValue: valor, useAnimatedStyle: () => ({}), cancelAnimation() {}, runOnJS: (f) => f,
      // Como cuando otra animación la interrumpe: nunca avisa que terminó.
      withTiming: (v, _, alFinal) => (alFinal?.(false), v),
    },
    'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/tokens.ts')[k] ?? mundo.cargar('src/theme/motion.ts')[k] ?? cualquiera() }),
    'src/shared/ui/index.ts': { Badge: caja('Text'), Card: caja('View'), NotaInfo: caja('View'), Presionable: caja('Pressable') },
    'src/shared/ui/AudioButton.tsx': { AudioButton: caja('Audio') },
    'src/shared/ui/GrupoAudio.tsx': { GrupoAudio: caja('Grupo') },
    'src/shared/ui/fx/FraseKaraoke.tsx': { FraseKaraoke: () => null },
    'src/shared/ui/fx/useVozFrase.ts': { useVozFrase: () => ({ palabras: [], voz: {}, sonandoNormal: false, sonandoLenta: false }) },
    'src/shared/ui/fx/useVozEnVivo.ts': { useVozEnVivo: () => ({ sonando: false }) },
    'src/services/audio.ts': { play: async () => {}, playSlow: async () => {}, stop() {} },
    'src/services/haptics.ts': { tapLight() {} },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => false },
  });
  const { DetalleForma } = mundo.cargar('src/features/phrasal/components/DetalleForma.tsx');
  const forma = (id, particula, significado) => ({ id, verbo: 'get', particula, frase: `get ${particula}`, significado, ejemplo: `I get ${particula}.`, traduccion: 't', nota: 'n', vulgaridad: 0, separable: false, audio_frase: `f${id}`, audio_significado: `s${id}` });
  const ver = (f) => {
    const nodos = mundo.aplanar(mundo.montar(mundo.jsx(DetalleForma, { forma: f, direccion: 1, eje: 'y' })));
    return { texto: nodos.map((n) => n.texto ?? '').join(' '), audio: nodos.find((n) => n.type === 'Audio').props.path };
  };
  assert.match(ver(forma(1, 'over', 'superar algo')).texto, /superar algo/);
  const otra = ver(forma(2, 'along', 'llevarse bien'));
  assert.match(otra.texto, /llevarse bien/);
  assert.ok(!/superar/.test(otra.texto), 'la tarjeta se quedó con la forma anterior');
  assert.equal(otra.audio, 's2');
});

/** El marco de imagen real sobre el servicio de medios real; de mentira, el disco, la red y el permiso. */
function marco({ red = true, permiso = true, fin = 'ok' } = {}) {
  const g = { disco: new Set(), red, permiso, fin, soltar: null, alGuardar: null, alRed: null };
  class File {
    constructor(...p) { this.uri = p.map((x) => x.uri ?? x).join('/'); }
    get exists() { return g.disco.has(this.uri); }
    get size() { return 1; }
    delete() { g.disco.delete(this.uri); }
    async move(d) { g.disco.delete(this.uri); g.disco.add(d.uri); }
  }
  const mundo = crearMundo({
    'expo-asset': { Asset: { fromModule: () => ({ width: 1, height: 1 }) } },
    'expo-image': { Image: 'Imagen' },
    'expo-linear-gradient': { LinearGradient: 'Degradado' },
    'react-native-svg': { __esModule: true, default: 'Svg', Defs: 'Defs', Line: 'Line', Pattern: 'Pattern', Rect: 'Rect' },
    'expo-file-system': { Directory: File, File, Paths: { document: 'doc' } },
    'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/tokens.ts')[k] ?? mundo.cargar('src/theme/motion.ts')[k] ?? cualquiera() }),
    'src/shared/ui/PuntoMundo.tsx': { PuntoMundo: () => null },
    'src/shared/ui/esqueleto/index.ts': { Hueso: caja('Hueso'), ProveedorEsqueleto: caja('View') },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'src/assets/bundled.ts': { PACKS_INCLUIDOS: [], bundledModule: () => null, isBundled: () => false, BUNDLED_COUNT: 0 },
    'src/data/repos/medios.ts': { registrarMedio: async () => {}, registrarMedios: async () => {} },
    'src/services/cuenta/consentimiento.ts': { vigente: async () => g.permiso, alGuardar: (f) => (g.alGuardar = f) },
    'src/services/conexion.ts': { esWifi: () => g.red, escucharRed: async () => {}, sinConexion: () => !g.red, suscribirRed: (f) => ((g.alRed ??= f), () => {}) },
    'src/services/faltaAudio.ts': { avisarFalta() {} },
    'src/services/bajarMedio.ts': {
      concurrenciaPermitida: () => 3,
      bajarConReintentos: (_, parte) => new Promise((listo) => (g.soltar = () => { if (g.fin === 'ok') g.disco.add(parte.uri); listo(g.fin); })),
    },
  });
  const { MarcoImagen } = mundo.cargar('src/shared/ui/MarcoImagen.tsx');
  /** 'foto' (la imagen de la frase), 'hueso' o 'wero'. */
  const ver = () => {
    const nodos = mundo.aplanar(mundo.montar(mundo.jsx(MarcoImagen, { path: 'img/900.webp' })));
    if (nodos.some((n) => n.type === 'Imagen' && typeof n.props.source === 'object')) return 'foto';
    return nodos.some((n) => n.type === 'Hueso') ? 'hueso' : 'wero';
  };
  return { g, ver, sucio: () => mundo.sucio() };
}
const respiro = () => new Promise((r) => setTimeout(r, 5));

await prueba('imagen con internet: hueso mientras baja y luego la foto, nunca Wero', async () => {
  const { g, ver, sucio } = marco();
  assert.equal(ver(), 'hueso');
  await respiro();
  assert.equal(ver(), 'hueso');
  g.soltar();
  await respiro();
  assert.ok(sucio(), 'llegó la imagen y nadie le avisó al marco');
  assert.equal(ver(), 'foto');
});

await prueba('imagen que no va a llegar: Wero, y el hueso no se queda para siempre', async () => {
  assert.equal(marco({ red: false }).ver(), 'wero', 'sin conexión');

  const sinPermiso = marco({ permiso: false });
  sinPermiso.ver();
  await respiro();
  assert.ok(sinPermiso.sucio(), 'sin permiso el marco no se entera de que no va a bajar');
  assert.equal(sinPermiso.ver(), 'wero', 'sin permiso');
  sinPermiso.g.permiso = true;
  sinPermiso.g.alGuardar('descargas', true);
  assert.equal(sinPermiso.ver(), 'hueso', 'al aceptar vuelve a bajar');

  const rota = marco({ fin: 'no_existe' });
  rota.ver();
  await respiro();
  rota.g.soltar();
  await respiro();
  assert.ok(rota.sucio(), 'la descarga falló y nadie le avisó al marco');
  assert.equal(rota.ver(), 'wero', 'falló');
});

await prueba('«Voz del teléfono» cabe entre la barra de estado y el título', () => {
  const mundo = crearMundo({
    '@react-native-async-storage/async-storage': { __esModule: true, default: {} },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 40, bottom: 0, left: 0, right: 0 }) },
    'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/tokens.ts')[k] ?? cualquiera() }),
    'src/services/audio/vozTelefono.ts': { hablando: () => true, suscribirVoz: () => () => {}, vozFaltante: () => null },
    'src/services/fallas.ts': { registrarFalla() {} },
    'src/shared/ui/Button.tsx': { Button: () => null }, 'src/shared/ui/Card.tsx': { Card: caja('View') }, 'src/shared/ui/Icon.tsx': { Icon: () => null },
  });
  const { AvisoVozTelefono } = mundo.cargar('src/shared/ui/AvisoVozTelefono.tsx');
  const { layout } = mundo.cargar('src/theme/tokens.ts');
  const nodos = mundo.aplanar(mundo.montar(mundo.jsx(AvisoVozTelefono, {})));
  const [lugar, marca] = nodos.filter((n) => n.type === 'View').map((n) => plano(n.props.style));
  assert.ok(lugar.top >= 40, 'se mete bajo la barra de estado');
  // El encabezado mide `tapMin` y centra el título (md) con su subtítulo (xs): lo que sobra arriba también es hueco.
  const { font } = mundo.cargar('src/theme/tokens.ts');
  const renglones = (font.size.md + font.size.xs) * 1.3 + 2;
  const hueco = layout.screenPad + (layout.tapMin - renglones) / 2;
  assert.ok(marca.height > 0 && lugar.top + marca.height <= 40 + hueco, `baja hasta el título (hueco de ${hueco} dp)`);
});

const leer = (archivo) => JSON.parse(fs.readFileSync(new URL(`../assets/${archivo}`, import.meta.url), 'utf8'));
const TEMAS_CON_PERSONAS = ['g_114', 'g_115', 'g_01', 'g_02', 'g_03', 'g_04', 'g_05', 'g_07', 'g_08', 'g_14', 'g_76', 'g_86'];
const PERSONAS = ['i', 'you', 'he', 'she', 'it', 'we', 'they'];
const temas = leer('data/gramatica.json').temas;

await prueba('gramática: las siete personas en cada forma, y cada audio dice justo lo que dice su botón', () => {
  const declarado = new Map(leer('medios.json').map((m) => [m.archivo, m.texto]));
  const igual = (t) => t.toLowerCase().replace(/[.!?]$/, '');
  for (const id of TEMAS_CON_PERSONAS) {
    for (const [tipo, forma] of Object.entries(temas.find((t) => t.id === id).formas)) {
      const formas = (forma.personas ?? []).flatMap((p) => p.formas);
      const escritas = new Set(formas.flatMap((f) => f.texto.toLowerCase().match(/[a-z]+/g)));
      assert.deepEqual(PERSONAS.filter((p) => !escritas.has(p)), [], `${id} ${tipo}: faltan personas`);
      for (const f of formas) assert.equal(igual(declarado.get(f.audio) ?? ''), igual(f.texto), f.audio);
      assert.equal(new Set(formas.map((f) => f.audio)).size, formas.length, `${id} ${tipo}: un audio repetido`);
    }
  }
});

await prueba('gramática: cada forma es un botón; un toque suena, otro lo pausa y otro lo repite', async () => {
  const g = { pedidos: [], suena: false, avisar: null };
  const mundo = crearMundo({
    'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/tokens.ts')[k] ?? cualquiera() }),
    'src/shared/ui/index.ts': { AudioButton: () => null, Card: caja('View'), Icon: caja('Icono'), Presionable: caja('Pressable') },
    'src/shared/ui/TextoNegrita.tsx': { TextoNegrita: () => null },
    'src/features/gramatica/components/Explicacion.tsx': { Explicacion: () => null, Glosas: () => null, PalabrasDificiles: ({ audio }) => ({ type: 'Dificil', props: { audio } }) },
    'src/shared/hooks/useHaySonido.ts': { useHaySonido: () => true },
    'src/services/haptics.ts': { tapLight() {} },
    'src/services/audio.ts': {
      isPlaying: () => g.suena, stop: () => void (g.suena = false), alReproducir: (f) => ((g.avisar = f), () => {}),
      play: async (ruta) => { g.pedidos.push(ruta); g.suena = true; g.avisar({ ruta, rate: 1 }); },
    },
  });
  const { ListaFormas } = mundo.cargar('src/features/gramatica/components/SeccionesV3.tsx');
  const { formas } = temas.find((t) => t.id === 'g_114');
  const { afirmativa } = formas;
  const ver = () => mundo.aplanar(mundo.montar(mundo.jsx(ListaFormas, { formas: { afirmativa } })));
  const boton = (texto) => ver().find((n) => n.type === 'Pressable' && mundo.textoDe(n) === texto);
  const icono = (texto) => mundo.aplanar([boton(texto)]).find((n) => n.type === 'Icono').props.name;
  assert.deepEqual(ver().filter((n) => n.type === 'Pressable').map(mundo.textoDe), ['I am', "I'm", 'you are', "you're", 'he is', "he's", 'she is', "she's", 'it is', "it's", 'we are', "we're", 'they are', "they're"]);
  const dificiles = ver().filter((n) => n.type === 'Dificil').map((n) => n.props.audio);
  for (const f of afirmativa.tabla) assert.ok(dificiles.includes(f.audio), 'se perdieron las palabras difíciles');

  boton("he's").props.onPress();
  assert.deepEqual([icono("he's"), icono('he is')], ['pause', 'play'], 'solo el que suena se vuelve pausa');
  boton("he's").props.onPress();
  assert.equal(g.suena, false, 'el segundo toque no lo pausó');
  assert.equal(icono("he's"), 'play');
  boton("he's").props.onPress();
  assert.deepEqual(g.pedidos, ['aud/gram/g_114_afi_he2.mp3', 'aud/gram/g_114_afi_he2.mp3']);
  g.suena = false;
  await new Promise((r) => setTimeout(r, 1700));
});

console.log(`\ncheck:correcciones-v24: ${total} pruebas ok`);
