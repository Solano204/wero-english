import React, { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { AvisoActividad } from '@/app/AvisoActividad';
import { AvisoComunidad } from '@/app/AvisoComunidad';
import { RootNavigator } from '@/app/navegacion/RootNavigator';
import { navTheme } from '@/app/navegacion/temaNavegacion';
import { navigationRef } from '@/shared/navegacion/navigationRef';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { useReportesPendientes } from '@/app/arranque/useReportesPendientes';
import { useBarraOculta } from '@/app/arranque/useBarraOculta';
import { OCULTAR_BARRA_ESTADO } from '@/config/pantalla';
import * as audio from '@/services/audio';
import { color, tema } from '@/theme';
import { marcar } from '@/shared/utils/marcasArranque';
import { vaciarConMemoriaBaja } from '@/services/memoria';
import { setSoloWifi } from '@/services/media';
import { escucharRed } from '@/services/conexion';
import { prepararVoces } from '@/services/audio/vozTelefono';
import { reanudarPaquete } from '@/services/paqueteCompleto';
import { revisarComunidad } from '@/services/comunidad';
import { pausarUso, reanudarUso } from '@/services/anuncios';
import { trasArranque } from '@/services/trasArranque';
import { AvisoVozTelefono } from '@/shared/ui/AvisoVozTelefono';
import { instalarManejadoresDeFallas, setPantallaActual, sinEsperar } from '@/services/fallas';

// Antes de cualquier render: un error sin atrapar o una promesa rechazada queda anotado en el teléfono.
instalarManejadoresDeFallas();

marcar('app');
void SplashScreen.preventAutoHideAsync();

export default function App() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const loadSettings = useSettingsStore((s) => s.load);
  const soloWifi = useSettingsStore((s) => s.soloWifi);
  const rutaPrevia = useRef<string | undefined>(undefined);
  useBarraOculta();
  useReportesPendientes(user);

  // El splash se esconde cuando el arranque terminó (base, catálogo y sesión), no cuando React montó: si se
  // esconde antes, se ve un parpadeo negro. Las fuentes ya vienen dentro del APK (plugin de expo-font en
  // app.json): no hay que esperarlas.
  useEffect(() => {
    if (status !== 'booting') void SplashScreen.hideAsync().then(() => marcar('splash'), () => undefined);
  }, [status]);

  // Los ajustes se cargan al entrar y al cambiar de usuario.
  useEffect(() => {
    if (user) sinEsperar(loadSettings(user.id), 'ajustes:cargar');
  }, [user, loadSettings]);

  // «Solo con wifi» manda sobre cada descarga de R2.
  useEffect(() => {
    setSoloWifi(soloWifi);
  }, [soloWifi]);

  // Al pasar a segundo plano se corta todo el audio. Al volver no se
  // reanuda nada solo: lo que tenga su propio "Reanudar" (Modo oído en
  // pausa) sigue ahí, pero el usuario decide cuándo seguir.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') audio.detenerTodo();
      // Los 5 minutos entre anuncios cuentan solo con la app en pantalla.
      if (estado === 'active') reanudarUso('fondo');
      else pausarUso('fondo');
      // Pudo volver de instalar una voz en los ajustes de Android.
      if (estado === 'active') {
        void prepararVoces();
        void revisarComunidad();
      }
    });
    return () => sub.remove();
  }, []);

  // Sin internet la app sigue sonando: se sabe desde el principio si hay red y qué voces trae el teléfono.
  useEffect(() => {
    void escucharRed();
    trasArranque(prepararVoces);
    trasArranque(reanudarPaquete);
    trasArranque(revisarComunidad);
  }, []);

  // Con poca memoria se sueltan las cachés que se vuelven a armar solas (services/memoria.ts).
  useEffect(() => vaciarConMemoriaBaja(), []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.bg }}>
      <SafeAreaProvider>
        <ErrorBoundary alcance="app">
          <NavigationContainer
            ref={navigationRef}
            theme={navTheme}
            onReady={() => {
              rutaPrevia.current = navigationRef.getCurrentRoute()?.name;
              setPantallaActual(rutaPrevia.current);
              audio.setPantallaAudio(rutaPrevia.current ?? null);
            }}
            onStateChange={() => {
              const actual = navigationRef.getCurrentRoute()?.name;
              const previa = rutaPrevia.current;
              // Hablar con Wero y Practica una palabra (la misma pantalla) no cuentan para el siguiente anuncio.
              if (actual === 'ConversacionVoz') pausarUso('voz');
              else reanudarUso('voz');
              // Cualquier cambio de ruta (pantalla nueva encima, atrás, el
              // gesto de atrás o cambio de pestaña) corta TODO el audio antes
              // de que la pantalla que entra reproduzca lo suyo: el corte va
              // primero, el play automático de la nueva (p. ej. la primera
              // tarjeta de Estudio) sigue sonando después, sin competir.
              if (actual !== previa) audio.detenerTodo();
              rutaPrevia.current = actual;
              setPantallaActual(actual);
              audio.setPantallaAudio(actual ?? null);
            }}
          >
            <StatusBar hidden={OCULTAR_BARRA_ESTADO} style={tema.claro ? 'dark' : 'light'} />
            <RootNavigator />
            <AvisoActividad />
            <AvisoVozTelefono />
            <AvisoComunidad />
          </NavigationContainer>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
