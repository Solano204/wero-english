import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState, Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { ORIGEN_APP, PAUSAR, VOLVER_AL_CLIP, leerMensaje, paginaYoutube, type MensajeYoutube } from '@/features/clips/logic/paginaYoutube';
import { sinEsperar } from '@/services/fallas';
import type { Clip } from '@/domain/clips';

/** YouTube pide que el reproductor mida al menos 200 × 200. */
const ALTO_MINIMO = 200;
const PROPORCION = 9 / 16;

interface Props {
  clip: Clip;
  /** El segundo donde arranca: el inicio de la escena o la línea donde se quedó. */
  desde: number;
  onMensaje: (m: MensajeYoutube) => void;
  /** Each increase takes the video back to the start of the clip: the person asked for it. */
  pedidoVolver?: number;
  /** Lo último que la persona le pidió al video (repetir la línea, más lento). `n` crece con cada toque. */
  orden?: { n: number; js: string } | null;
}

const abrirAfuera = (url: string) => {
  if (url.startsWith('https://')) sinEsperar(Linking.openURL(url), 'clips:abrirAfuera');
};

/** El reproductor oficial de YouTube, a todo el ancho. Nada se pinta encima: es una regla de YouTube. */
export function ReproductorYoutube({ clip, desde, onMensaje, pedidoVolver = 0, orden = null }: Props) {
  const web = useRef<WebView>(null);
  const { width } = useWindowDimensions();
  const source = useMemo(() => ({ html: paginaYoutube(clip, desde), baseUrl: ORIGEN_APP }), [clip, desde]);

  useEffect(() => {
    if (pedidoVolver > 0) web.current?.injectJavaScript(VOLVER_AL_CLIP);
  }, [pedidoVolver]);

  useEffect(() => {
    if (orden) web.current?.injectJavaScript(orden.js);
  }, [orden]);

  // YouTube no permite que siga sonando con la pantalla tapada o la app atrás.
  useFocusEffect(useCallback(() => () => web.current?.injectJavaScript(PAUSAR), []));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') web.current?.injectJavaScript(PAUSAR);
    });
    return () => sub.remove();
  }, []);

  const recibir = (e: WebViewMessageEvent) => {
    const mensaje = leerMensaje(e.nativeEvent.data);
    if (mensaje) onMensaje(mensaje);
  };

  return (
    <View style={{ width, height: Math.max(ALTO_MINIMO, width * PROPORCION) }}>
      <WebView
        ref={web}
        source={source}
        style={styles.web}
        originWhitelist={['https://*', 'about:*']}
        onMessage={recibir}
        // Los enlaces del reproductor y de sus anuncios abren en el navegador o en YouTube, no dentro de la app.
        onOpenWindow={(e) => abrirAfuera(e.nativeEvent.targetUrl)}
        onShouldStartLoadWithRequest={({ url }) => {
          if (url === 'about:blank' || url.startsWith(ORIGEN_APP)) return true;
          abrirAfuera(url);
          return false;
        }}
        onRenderProcessGone={() => onMensaje({ tipo: 'sin_red' })}
        // El play lo manda la app solo cuando la persona toca «Repetir esta línea» o «Volver al clip»: sin esto, Android lo ignora
        // hasta el primer toque dentro del video y se queda la portada.
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        allowFileAccess={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({ web: { flex: 1 } });
