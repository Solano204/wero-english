import type { Clip } from '@/domain/clips';

/** YouTube exige saber qué app incrusta el video (sin esto da el error 153): es el id de la app como dirección. */
export const ORIGEN_APP = 'https://app.wero.mobile';

export type MensajeYoutube =
  | { tipo: 'tiempo'; t: number }
  | { tipo: 'reproduce' }
  | { tipo: 'error'; codigo: number }
  | { tipo: 'sin_red' };

/** Lo que manda la página. Cualquier otra cosa se ignora. */
export function leerMensaje(crudo: string): MensajeYoutube | null {
  try {
    const m = JSON.parse(crudo) as Record<string, unknown> | null;
    if (m?.tipo === 'tiempo' && typeof m.t === 'number') return { tipo: 'tiempo', t: m.t };
    if (m?.tipo === 'error' && typeof m.codigo === 'number') return { tipo: 'error', codigo: m.codigo };
    if (m?.tipo === 'reproduce' || m?.tipo === 'sin_red') return { tipo: m.tipo };
    return null;
  } catch {
    return null;
  }
}

/** Pausa el video desde la app (al salir de la pantalla o mandar la app atrás). */
export const PAUSAR = 'window.pausar && window.pausar(); true;';

/** Takes the video back to the start of the clip and plays it. Only ever run because the person asked for it. */
export const VOLVER_AL_CLIP = 'window.volverAlClip && window.volverAlClip(); true;';

/** Va al segundo de una línea y le da play. Solo porque la persona tocó «Repetir esta línea». */
export const irASegundo = (t: number): string => `window.irASegundo && window.irASegundo(${Number(t)}); true;`;

/** 1 es la velocidad normal. */
export const ponerVelocidad = (v: number): string => `window.ponerVelocidad && window.ponerVelocidad(${Number(v)}); true;`;

/**
 * La página con el reproductor oficial de YouTube y nada más: sin capas encima ni nada que toque los anuncios.
 * Manda el segundo del video cada 250 ms. El reproductor manda: arranca en `desde` (el inicio, o la línea guardada) y se pausa una vez cuando la
 * reproducción cruza `fin` por sí sola, pero si la persona mueve la barra o le da play, se queda donde ella lo puso.
 * Nunca se le regresa a la fuerza.
 */
export function paginaYoutube({ video, inicio, fin }: Pick<Clip, 'video' | 'inicio' | 'fin'>, desde = inicio): string {
  const datos = JSON.stringify({ video, inicio, fin, desde, origen: ORIGEN_APP });
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html, body, #jugador { margin: 0; width: 100%; height: 100%; background: black; overflow: hidden; }</style>
</head>
<body>
<div id="jugador"></div>
<script>
var clip = ${datos};
var jugador = null, listo = false, pausoEnFin = false, ultimo = -1;
var SALTO = 2;
function avisar(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
function sinRed() { if (!listo) avisar({ tipo: 'sin_red' }); }
function pausar() { if (listo) jugador.pauseVideo(); }
function volverAlClip() { if (!listo) return; jugador.seekTo(clip.inicio, true); jugador.playVideo(); }
function irASegundo(t) { if (!listo) return; jugador.seekTo(t, true); jugador.playVideo(); }
function ponerVelocidad(v) { if (listo) jugador.setPlaybackRate(v); }
function onYouTubeIframeAPIReady() {
  jugador = new YT.Player('jugador', {
    width: '100%', height: '100%', videoId: clip.video,
    playerVars: { start: clip.desde, playsinline: 1, rel: 0, fs: 0, hl: 'es', origin: clip.origen },
    events: {
      onReady: function () { listo = true; },
      onError: function (e) { listo = true; avisar({ tipo: 'error', codigo: e.data }); },
      onStateChange: function (e) {
        if (e.data === 1) avisar({ tipo: 'reproduce' });
      }
    }
  });
}
setInterval(function () {
  if (!listo || !jugador.getCurrentTime) return;
  var t = jugador.getCurrentTime();
  if (typeof t !== 'number' || t === ultimo) return;
  var antes = ultimo;
  ultimo = t;
  avisar({ tipo: 'tiempo', t: t });
  if (t < clip.fin) pausoEnFin = false;
  var cruzo = antes >= clip.inicio && antes < clip.fin && t >= clip.fin && t - antes < SALTO;
  if (cruzo && !pausoEnFin && jugador.getPlayerState() === 1) { pausoEnFin = true; jugador.pauseVideo(); }
}, 250);
setTimeout(sinRed, 15000);
</script>
<script src="https://www.youtube.com/iframe_api" onerror="sinRed()"></script>
</body>
</html>`;
}
