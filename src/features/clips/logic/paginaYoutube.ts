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

/**
 * La página con el reproductor oficial de YouTube y nada más: sin capas encima ni nada que toque los anuncios.
 * Manda el segundo del video cada 250 ms. Al llegar a `fin` pausa (el parámetro `end` deja de valer si el usuario
 * adelanta), y darle play de nuevo regresa al inicio del clip.
 */
export function paginaYoutube({ video, inicio, fin }: Pick<Clip, 'video' | 'inicio' | 'fin'>): string {
  const datos = JSON.stringify({ video, inicio, fin, origen: ORIGEN_APP });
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
var jugador = null, listo = false, terminado = false, ultimo = -1;
function avisar(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
function sinRed() { if (!listo) avisar({ tipo: 'sin_red' }); }
function pausar() { if (listo) jugador.pauseVideo(); }
function onYouTubeIframeAPIReady() {
  jugador = new YT.Player('jugador', {
    width: '100%', height: '100%', videoId: clip.video,
    playerVars: { start: clip.inicio, end: clip.fin, playsinline: 1, rel: 0, fs: 0, hl: 'es', origin: clip.origen },
    events: {
      onReady: function () { listo = true; },
      onError: function (e) { listo = true; avisar({ tipo: 'error', codigo: e.data }); },
      onStateChange: function (e) {
        if (e.data === 0) terminado = true;
        if (e.data !== 1) return;
        avisar({ tipo: 'reproduce' });
        if (terminado) { terminado = false; jugador.seekTo(clip.inicio, true); }
      }
    }
  });
}
setInterval(function () {
  if (!listo || !jugador.getCurrentTime) return;
  var t = jugador.getCurrentTime();
  if (typeof t !== 'number' || t === ultimo) return;
  ultimo = t;
  avisar({ tipo: 'tiempo', t: t });
  if (t >= clip.fin && !terminado && jugador.getPlayerState() === 1) { terminado = true; jugador.pauseVideo(); }
}, 250);
setTimeout(sinRed, 15000);
</script>
<script src="https://www.youtube.com/iframe_api" onerror="sinRed()"></script>
</body>
</html>`;
}
