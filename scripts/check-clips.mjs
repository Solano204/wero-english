/**
 * Clips (src/features/clips):
 *
 *   npm run check:clips
 *
 *  - clips.json: sin clips por revisar, ids únicos, líneas en orden y dentro del clip, y `limpio` al día con la lista;
 *  - Modo Limpio, grupos y la línea que toca según el segundo del video;
 *  - la página del reproductor corre contra un YouTube falso: pausa en `fin`, repite desde `inicio`, avisa errores;
 *  - las reglas de YouTube: líneas debajo del video, nada encima y sin publicidad propia en la pantalla.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, importarTs, leer } from './lib/importarTs.mjs';
import { groseriasDeClip, groseriasEn } from './lib/groserias.mjs';

const dom = await importarTs('src/domain/clips.ts');
const { paginaYoutube, leerMensaje, ORIGEN_APP, PAUSAR, VOLVER_AL_CLIP } = await importarTs('src/features/clips/logic/paginaYoutube.ts');
const clips = JSON.parse(leer('assets/data/clips.json'));

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

prueba('clips.json: ids únicos, videos válidos y líneas en orden dentro del clip', () => {
  assert.equal(new Set(clips.map((c) => c.id)).size, clips.length);
  for (const c of clips) {
    assert.match(c.video, /^[\w-]{11}$/, c.id);
    assert.ok(!('revisar' in c), `${c.id} trae revisar`);
    assert.ok(c.lineas.length > 0, c.id);
    c.lineas.forEach((l, i) => {
      assert.ok(l.en && l.es && l.t >= c.inicio && l.t < c.fin, `${c.id} línea ${i}`);
      assert.ok(i === 0 || l.t > c.lineas[i - 1].t, `${c.id} línea ${i} en desorden`);
    });
  }
});

prueba('la lista de groserías: atrapa las fuertes y no palabras que solo las contienen', () => {
  for (const t of ['You idiot', "that's bullshit", 'God damn it', 'goddamn right', 'What the hell', 'kiss my ass', 'Screw it.']) {
    assert.ok(groseriasEn(t).length > 0, t);
  }
  for (const t of ['Hello class', 'a glass of water', 'the shell passed', 'I screwed up', "I'm freaking out", 'assume']) {
    assert.deepEqual(groseriasEn(t), [], t);
  }
});

prueba('`limpio` está al día y Modo Limpio esconde exactamente los que traen groserías', () => {
  for (const c of clips) assert.equal(c.limpio, groseriasDeClip(c).length === 0, `${c.id}: corre npm run build:clips`);
  const visibles = dom.clipsVisibles(clips, true);
  assert.ok(visibles.every((c) => c.limpio));
  assert.equal(visibles.length, clips.filter((c) => c.limpio).length);
  assert.ok(visibles.length < clips.length);
  assert.equal(dom.clipsVisibles(clips, false).length, clips.length);
  for (const h of ['useClips', 'useClip']) assert.match(leer(`src/features/clips/hooks/${h}.ts`), /clipsVisibles\([^;]*modoLimpio\)/);
});

prueba('los grupos traen todos los clips una sola vez, con las sueltas y las sin nombre al final', () => {
  const grupos = dom.agruparClips(clips);
  assert.deepEqual(grupos.flatMap((g) => g.data.map((c) => c.id)).sort(), clips.map((c) => c.id).sort());
  assert.deepEqual(grupos.slice(-2).map((g) => g.titulo), [dom.GRUPO_SUELTAS, dom.GRUPO_SIN_NOMBRE]);
  assert.ok(grupos.slice(0, -2).every((g) => g.data.length > 1));
  assert.deepEqual(dom.agruparClips([]), []);
});

prueba('la línea sale del segundo del video, también al regresar', () => {
  const lineas = [{ t: 10 }, { t: 17 }, { t: 25 }];
  const esperado = [[0, -1], [9.9, -1], [10, 0], [16.99, 0], [17, 1], [400, 2], [12, 0]];
  for (const [t, i] of esperado) assert.equal(dom.indiceLinea(lineas, t), i, `segundo ${t}`);
  assert.equal(dom.duracionClip({ inicio: 3, fin: 68 }), '1:05');
});

/** Corre la página con un YT falso y deja mover el video y el reloj a mano. */
function correrPagina(clip) {
  const mensajes = [];
  const llamadas = [];
  const relojes = {};
  const yt = { t: 0, estado: -1 };
  let opciones;
  const window = { ReactNativeWebView: { postMessage: (m) => mensajes.push(leerMensaje(m)) } };
  const contexto = vm.createContext({
    window,
    setInterval: (fn) => (relojes.tic = fn),
    setTimeout: (fn) => (relojes.plazo = fn),
    YT: {
      Player: class {
        constructor(_, o) { opciones = o; }
        getCurrentTime() { return yt.t; }
        getPlayerState() { return yt.estado; }
        pauseVideo() { yt.estado = 2; llamadas.push('pausa'); }
        seekTo(t) { yt.t = t; llamadas.push(`ir a ${t}`); }
        playVideo() { yt.estado = 1; llamadas.push('play'); }
      },
    },
  });
  const js = paginaYoutube(clip).match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInContext(js, contexto);
  contexto.onYouTubeIframeAPIReady();
  // En un navegador, las funciones globales de la página cuelgan de window.
  window.pausar = contexto.pausar;
  window.volverAlClip = contexto.volverAlClip;
  const estado = (data) => { yt.estado = data; opciones.events.onStateChange({ data }); };
  const segundo = (t) => { yt.t = t; relojes.tic(); };
  return { opciones, mensajes, llamadas, relojes, estado, segundo, contexto };
}
const CLIP = { video: 'KeOdkD6BySo', inicio: 100, fin: 130 };

/** A page already playing inside the clip, at second 110. */
function reproduciendo() {
  const p = correrPagina(CLIP);
  p.opciones.events.onReady();
  p.estado(1);
  p.segundo(110);
  return p;
}
const tiempos = (p) => p.mensajes.filter((m) => m.tipo === 'tiempo').map((m) => m.t);

prueba('la página arranca en el fragmento, manda el tiempo y se pausa una vez cuando la reproducción cruza fin', () => {
  const p = correrPagina(CLIP);
  assert.equal(p.opciones.videoId, CLIP.video);
  assert.equal(p.opciones.playerVars.start, 100);
  assert.equal('end' in p.opciones.playerVars, false, 'el corte en fin es de la página: con `end`, YouTube da el video por terminado y la barra deja de ser de la persona');
  assert.equal(p.opciones.playerVars.origin, ORIGEN_APP);
  p.opciones.events.onReady();
  p.estado(1);
  p.segundo(110);
  assert.deepEqual(p.mensajes, [{ tipo: 'reproduce' }, { tipo: 'tiempo', t: 110 }]);
  p.segundo(129.9);
  assert.deepEqual(p.llamadas, []);
  p.segundo(130.1);
  assert.deepEqual(p.llamadas, ['pausa']);
  // Play again: it goes on from where it is. No jump back, and it is not paused a second time.
  p.estado(1);
  p.segundo(130.4);
  p.segundo(131);
  assert.deepEqual(p.llamadas, ['pausa']);
  vm.runInContext(PAUSAR, p.contexto);
  assert.equal(p.llamadas.at(-1), 'pausa');
});

prueba('el reproductor manda: mover la barra nunca regresa el video ni lo pausa, esté donde esté', () => {
  const saltos = [
    ['adelante dentro del clip', 125],
    ['atrás dentro del clip', 101],
    ['antes del clip', 5],
    ['pasado el fin', 131],
    ['al minuto 30 del video', 1800],
  ];
  for (const [nombre, destino] of saltos) {
    for (const pausado of [false, true]) {
      const p = reproduciendo();
      if (pausado) p.estado(2);
      p.segundo(destino);
      p.estado(1);
      p.segundo(destino + 0.25);
      assert.deepEqual(p.llamadas, [], `${nombre}${pausado ? ' (en pausa)' : ''}: la página movió o pausó el video`);
      assert.deepEqual(tiempos(p).slice(-2), [destino, destino + 0.25], `${nombre}: el tiempo que se avisa no es el del reproductor`);
    }
  }
});

prueba('después de pausar en fin, regresar la barra al clip sigue desde ahí y el fin vuelve a valer', () => {
  const p = reproduciendo();
  p.segundo(129.9);
  p.segundo(130.1);
  assert.deepEqual(p.llamadas, ['pausa']);
  p.segundo(112);
  p.estado(1);
  p.segundo(112.25);
  assert.deepEqual(p.llamadas, ['pausa'], 'regresó al inicio o volvió a pausar al mover la barra');
  p.segundo(129.9);
  p.segundo(130.1);
  assert.deepEqual(p.llamadas, ['pausa', 'pausa'], 'el fin del clip dejó de pausar después de regresar');
  // The video's own end (state 0) and a new play: still nothing forced.
  p.estado(0);
  p.estado(1);
  assert.equal(p.llamadas.filter((l) => l.startsWith('ir a')).length, 0);
});

prueba('fuera de la escena se sabe que se está fuera, y volver es solo cuando la persona lo pide', () => {
  const clip = { inicio: 100, fin: 130 };
  for (const [t, fuera] of [[5, true], [99.9, true], [100, false], [129.9, false], [130, true], [1800, true]]) assert.equal(dom.fueraDelClip(clip, t), fuera, `segundo ${t}`);
  const p = reproduciendo();
  p.segundo(1800);
  p.segundo(1800.25);
  assert.deepEqual(p.llamadas, [], 'fuera de la escena la página no hace nada por su cuenta');
  vm.runInContext(VOLVER_AL_CLIP, p.contexto);
  assert.deepEqual(p.llamadas, ['ir a 100', 'play'], 'al pedirlo, vuelve al inicio de la escena y sigue reproduciendo');
  p.segundo(100.25);
  assert.deepEqual(p.llamadas, ['ir a 100', 'play']);
  // Before the player is ready there is nothing to send back.
  const sinListo = correrPagina(CLIP);
  vm.runInContext(VOLVER_AL_CLIP, sinListo.contexto);
  assert.deepEqual(sinListo.llamadas, []);
});

prueba('fuera del clip no se resalta ninguna línea; dentro, la que va en ese segundo', () => {
  const clip = { inicio: 100, fin: 130, lineas: [{ t: 100 }, { t: 110 }, { t: 120 }] };
  const esperado = [[5, -1], [99.9, -1], [100, 0], [109.9, 0], [110, 1], [129.9, 2], [130, -1], [1800, -1], [115, 1]];
  for (const [t, i] of esperado) assert.equal(dom.lineaDelClip(clip, t), i, `segundo ${t}`);
});

prueba('la página avisa si YouTube no deja ver el video y si nunca cargó, sin confundirlos', () => {
  const caido = correrPagina(CLIP);
  caido.opciones.events.onError({ data: 150 });
  caido.relojes.plazo();
  assert.deepEqual(caido.mensajes, [{ tipo: 'error', codigo: 150 }]);
  const sinRed = correrPagina(CLIP);
  sinRed.relojes.plazo();
  assert.deepEqual(sinRed.mensajes, [{ tipo: 'sin_red' }]);
  for (const basura of ['', 'null', '{"tipo":"otro"}', '{"tipo":"tiempo","t":"5"}']) assert.equal(leerMensaje(basura), null);
});

prueba('un video caído queda marcado en la lista y en el reporte de errores; quedarse sin red no lo marca', () => {
  const h = leer('src/features/clips/hooks/useClip.ts');
  const [sinRed, error] = [h.indexOf("case 'sin_red'"), h.indexOf("case 'error'")];
  assert.ok(sinRed > 0 && error > sinRed);
  assert.match(h.slice(error), /marcarClipCaido\([\s\S]*registrarFalla\(/);
  assert.doesNotMatch(h.slice(sinRed, error), /marcarClipCaido/);
  assert.match(leer('src/features/clips/screens/ClipsScreen.tsx'), /item\.video in caidos/);
});

prueba('reglas de YouTube: las líneas van debajo del video, nada encima y sin publicidad propia', () => {
  const s = leer('src/features/clips/screens/ClipScreen.tsx');
  assert.match(s, /<ReproductorYoutube [^>]*\/>[\s\S]*<LineasClip /);
  for (const f of ['screens/ClipScreen.tsx', 'components/ReproductorYoutube.tsx', 'components/LineasClip.tsx']) {
    assert.doesNotMatch(leer(`src/features/clips/${f}`), /position: 'absolute'|absoluteFill|AdBar|AdFullScreen|pedirRecompensa|flotante/, f);
  }
});

prueba('la lista pide permiso antes de abrir un clip, y es la única entrada al reproductor', () => {
  assert.match(leer('src/features/clips/screens/ClipsScreen.tsx'), /if \(await pedir\('youtube'\)\) nav\.navigate\('Clip'/);
  const archivos = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).filter((f) => /\.tsx?$/.test(f));
  const entradas = archivos.filter((f) => /navigate\('Clip'/.test(leer(`src/${f}`)));
  assert.deepEqual(entradas.map((f) => path.basename(f)), ['ClipsScreen.tsx']);
});

console.log(`\ncheck:clips ${total} pruebas ok`);
