import React, { useEffect } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { TabNavigator } from './TabNavigator';
import { limitePorPantalla } from './limitePantalla';
import { navigate, navigationRef, volverAPestana } from '@/shared/navegacion/navigationRef';
import type { User } from '@/types';
import { NOTIF_TARGETS, type RootStackParams } from '@/types/rutas';
// Solo lo del arranque se importa aquí: el resto de las pantallas se evalúa la
// primera vez que se abre (ver `diferida`), no en el arranque en frío.
import { AuthScreen } from '@/features/cuenta/screens/AuthScreen';
import { BootScreen } from '@/app/arranque/BootScreen';
import { ANUNCIOS_ACTIVOS, COBROS_ACTIVOS } from '@/config/monetizacion';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { precargarDistractores } from '@/data/repos/distractores';
import { prepararAnuncios, quitarAnuncios } from '@/services/anuncios';
import { sinEsperar } from '@/services/fallas';
import * as notifications from '@/services/notificaciones';
import { color, motionDuration } from '@/theme';
import { listoParaDiferidos } from '@/services/trasArranque';

const Stack = createNativeStackNavigator<RootStackParams>();

/** Cuánto después de entrar se precarga lo de Estudiar: pasada la entrada de Inicio. */
const PRECARGA_MS = 2500;

export function RootNavigator() {
  const status = useAuthStore((s) => s.status);
  const settingsLoaded = useSettingsStore((s) => s.loaded);
  const onboardingHecho = useSettingsStore((s) => s.onboardingHecho);

  // Al tocar una notificación se abre la pantalla que dice abre_en.
  useEffect(() => {
    return notifications.onNotificationTap((abreEn) => {
      const target = NOTIF_TARGETS[abreEn] ?? 'Main';
      if (target === 'Main') volverAPestana('Inicio');
      else navigate(target, undefined);
    });
  }, []);

  // Si el arranque no termina en Inicio (la entrada o las preguntas de bienvenida), lo diferido corre ya.
  useEffect(() => {
    if (status === 'anon' || (status === 'signed' && settingsLoaded && !onboardingHecho)) listoParaDiferidos();
  }, [status, settingsLoaded, onboardingHecho]);

  // Ya dentro y con Inicio pintado, se prepara en segundo plano lo que Estudiar va a pedir.
  useEffect(() => {
    if (status !== 'signed') return;
    const t = setTimeout(() => {
      precargarDistractores();
      const user = useAuthStore.getState().user;
      const sub = user?.google_sub;
      // Paid, but it was left halfway: with its plan back, the ads go away.
      if (COBROS_ACTIVOS && sub) void import('@/services/cobros').then((c) => c.enviarPendientes(sub)).then((s) => s && quitarAnuncios());
      if (ANUNCIOS_ACTIVOS && user) sinEsperar(conAnuncios(user), 'entrada:anuncios');
    }, PRECARGA_MS);
    return () => {
      clearTimeout(t);
      quitarAnuncios();
    };
  }, [status]);

  if (status === 'booting') {
    return (
      <Stack.Navigator screenOptions={SCREEN_OPTIONS} screenLayout={limitePorPantalla}>
        <Stack.Screen name="Boot" component={BootScreen} />
      </Stack.Navigator>
    );
  }

  if (status === 'anon') {
    return (
      <Stack.Navigator screenOptions={SCREEN_OPTIONS} screenLayout={limitePorPantalla}>
        <Stack.Screen name="Auth" component={AuthScreen} />
        <Stack.Screen name="LegalDoc" getComponent={() => require('@/features/cuenta/screens/LegalDocScreen').LegalDocScreen} />
      </Stack.Navigator>
    );
  }

  // El onboarding va aquí y no dentro de las pestañas: mientras no se
  // conteste (o se salte) no debe existir barra inferior ni forma de
  // navegar a otro lado. Se espera a que carguen los ajustes para no
  // mostrarlo un instante a quien ya lo contestó.
  if (status === 'signed' && settingsLoaded && !onboardingHecho) {
    return (
      <Stack.Navigator screenOptions={SCREEN_OPTIONS} screenLayout={limitePorPantalla}>
        <Stack.Screen name="Onboarding" getComponent={() => require('@/features/cuenta/screens/OnboardingScreen').OnboardingScreen} />
        <Stack.Screen name="LegalDoc" getComponent={() => require('@/features/cuenta/screens/LegalDocScreen').LegalDocScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={SCREEN_OPTIONS} screenLayout={limitePorPantalla}>
      <Stack.Screen name="Main" component={TabNavigator} />

      {/* La sesión entra desde abajo: se siente como entrar a un modo,
          no como navegar a otra sección. */}
      <Stack.Group screenOptions={OPCIONES_MODO}>
        <Stack.Screen name="Study" getComponent={() => require('@/features/estudio/screens/StudyScreen').StudyScreen} />
        <Stack.Screen name="EarMode" getComponent={() => require('@/features/oido/screens/EarModeScreen').EarModeScreen} />
        <Stack.Screen name="Cazala" getComponent={() => require('@/features/juegos/cazala/screens/CazalaScreen').CazalaScreen} />
        <Stack.Screen name="Colmena" getComponent={() => require('@/features/juegos/colmena/screens/ColmenaScreen').ColmenaScreen} />
        <Stack.Screen name="Pares" getComponent={() => require('@/features/juegos/pares/screens/ParesScreen').ParesScreen} />
        <Stack.Screen name="Caida" getComponent={() => require('@/features/juegos/caida/screens/CaidaScreen').CaidaScreen} />
        <Stack.Screen
          name="GameEnd"
          getComponent={() => require('@/features/juegos/fin/screens/GameEndScreen').GameEndScreen}
          // Pares cierra su tablero con una ola de luz: el resumen entra con un fundido en vez de subir desde abajo.
          options={({ route }) => ({
            gestureEnabled: false,
            ...(route.params?.juego === 'pares' ? { animation: 'fade' as const, animationDuration: motionDuration.lento } : null),
          })}
        />
        <Stack.Screen name="MinimalPairs" getComponent={() => require('@/features/sonidos/screens/MinimalPairsScreen').MinimalPairsScreen} />
      </Stack.Group>

      <Stack.Screen name="Detail" getComponent={() => require('@/features/detalle/screens/DetailScreen').DetailScreen} />
      <Stack.Screen name="PackDetail" getComponent={() => require('@/features/vocabulario/screens/PackDetailScreen').PackDetailScreen} />
      <Stack.Screen name="WorldDetail" getComponent={() => require('@/features/vocabulario/screens/WorldDetailScreen').WorldDetailScreen} />
      <Stack.Screen name="ErrorDetail" getComponent={() => require('@/features/errores/screens/ErrorDetailScreen').ErrorDetailScreen} />
      <Stack.Screen name="Niveles" getComponent={() => require('@/features/juegos/niveles/screens/NivelesScreen').NivelesScreen} />
      <Stack.Screen name="Pronunciation" getComponent={() => require('@/features/sonidos/screens/PronunciationScreen').PronunciationScreen} />
      <Stack.Screen name="Contractions" getComponent={() => require('@/features/sonidos/screens/ContractionsScreen').ContractionsScreen} />
      <Stack.Screen name="Errors" getComponent={() => require('@/features/errores/screens/ErrorsScreen').ErrorsScreen} />
      <Stack.Screen name="Gramatica" getComponent={() => require('@/features/gramatica/screens/GramaticaScreen').GramaticaScreen} />
      <Stack.Screen name="GramaticaTema" getComponent={() => require('@/features/gramatica/screens/GramaticaTemaScreen').GramaticaTemaScreen} />
      <Stack.Screen name="Phrasal" getComponent={() => require('@/features/phrasal/screens/PhrasalScreen').PhrasalScreen} />
      <Stack.Screen
        name="PhrasalVerbo"
        getComponent={() => require('@/features/phrasal/screens/PhrasalVerboScreen').PhrasalVerboScreen}
        options={OPCIONES_FUNDIDO}
      />
      <Stack.Screen name="Stuck" getComponent={() => require('@/features/atoradas/screens/StuckScreen').StuckScreen} />
      <Stack.Screen name="Deck" getComponent={() => require('@/features/mazo/screens/DeckScreen').DeckScreen} />
      <Stack.Screen name="VozAlta" getComponent={() => require('@/features/hablar/screens/HablarScreen').HablarScreen} />
      <Stack.Screen name="Progress" getComponent={() => require('@/features/progreso/screens/ProgressScreen').ProgressScreen} />
      <Stack.Screen name="Settings" getComponent={() => require('@/features/ajustes/screens/SettingsScreen').SettingsScreen} />
      <Stack.Screen name="Downloads" getComponent={() => require('@/features/ajustes/screens/DownloadsScreen').DownloadsScreen} />
      <Stack.Screen name="MiPerfil" getComponent={() => require('@/features/ajustes/screens/PerfilScreen').PerfilScreen} />
      <Stack.Screen name="LegalDoc" getComponent={() => require('@/features/cuenta/screens/LegalDocScreen').LegalDocScreen} />
      <Stack.Screen name="AventuraMapa" getComponent={() => require('@/features/aventura/screens/AventuraMapaScreen').AventuraMapaScreen} />
      <Stack.Screen name="Shadowing" getComponent={() => require('@/features/shadowing/screens/ShadowingScreen').ShadowingScreen} />
      <Stack.Screen name="Clips" getComponent={() => require('@/features/clips/screens/ClipsScreen').ClipsScreen} />
      <Stack.Screen name="Clip" getComponent={() => require('@/features/clips/screens/ClipScreen').ClipScreen} />
      <Stack.Screen name="ConversacionVoz" getComponent={() => require('@/features/conversacion/screens/ConversacionVozScreen').ConversacionVozScreen} />
      <Stack.Screen name="PracticaPalabra" getComponent={() => require('@/features/conversacion/screens/PracticaPalabraScreen').PracticaPalabraScreen} />
      <Stack.Screen name="ConversacionesVoz" getComponent={() => require('@/features/conversacion/screens/ConversacionesVozScreen').ConversacionesVozScreen} />
      <Stack.Screen name="ResumenVoz" getComponent={() => require('@/features/conversacion/screens/ResumenVozScreen').ResumenVozScreen} />
      <Stack.Screen
        name="ReportarWero"
        getComponent={() => require('@/features/conversacion/screens/ReportarWeroScreen').ReportarWeroScreen}
        options={OPCIONES_HOJA}
      />
      <Stack.Screen name="Planes" getComponent={() => require('@/features/planes/screens/PlanesScreen').PlanesScreen} />
      <Stack.Screen name="Aventura" getComponent={() => require('@/features/aventura/screens/AventuraScreen').AventuraScreen} />
      <Stack.Screen name="PerfilRacha" getComponent={() => require('@/features/progreso/screens/PerfilRachaScreen').PerfilRachaScreen} />
      <Stack.Screen name="Logros" getComponent={() => require('@/features/progreso/screens/LogrosScreen').LogrosScreen} />
      <Stack.Screen name="Nota" getComponent={() => require('@/features/notas/screens/NotaScreen').NotaScreen} />
      <Stack.Screen
        name="NotaEditar"
        getComponent={() => require('@/features/notas/screens/NotaEditarScreen').NotaEditarScreen}
        options={OPCIONES_MODO}
      />
      <Stack.Screen
        name="NotaRapida"
        getComponent={() => require('@/features/notas/screens/NotaRapidaScreen').NotaRapidaScreen}
        // Nada se pinta encima del reproductor de YouTube: desde un clip es una pantalla normal, no una hoja transparente.
        options={({ route }) => (route.params.origen.tipo === 'clip' ? OPCIONES_MODO : OPCIONES_HOJA)}
      />
      <Stack.Screen name="Borrar" getComponent={() => require('@/features/cuenta/screens/BorrarScreen').BorrarScreen} />
      <Stack.Screen name="Azar" getComponent={() => require('@/features/frases-sueltas/screens/AzarScreen').AzarScreen} />
      <Stack.Screen name="Diagnostics" getComponent={() => require('@/features/ajustes/screens/DiagnosticsScreen').DiagnosticsScreen} />
      {/* Oculta, pero NO solo en __DEV__: los testers corren release y es ahí donde hay que medir el audio. */}
      <Stack.Screen
        name="DiagnosticoAudio"
        getComponent={() => require('@/features/ajustes/screens/DiagnosticoAudioScreen').DiagnosticoAudioScreen}
      />
      {__DEV__ ? <Stack.Screen name="SfxSampler" getComponent={() => require('@/features/ajustes/screens/SfxSamplerScreen').SfxSamplerScreen} /> : null}
      {__DEV__ ? <Stack.Screen name="ProbarVoz" getComponent={() => require('@/features/ajustes/screens/ProbarVozScreen').ProbarVozScreen} /> : null}
    </Stack.Navigator>
  );
}

async function conAnuncios({ id, google_sub: sub }: User): Promise<void> {
  const [{ admob }, { tienePlan }] = await Promise.all([import('@/services/admob'), import('@/services/planActual')]);
  await prepararAnuncios(async () => useAuthStore.getState().user?.id !== id || tienePlan(id, sub ?? null), admob);
}

/** Las pantallas que son un modo (sesión, juegos) entran desde abajo. */
const OPCIONES_MODO = { animation: 'slide_from_bottom' } as const;
/** Una hoja sobre la pantalla de antes, que se sigue viendo detrás del velo. */
const OPCIONES_HOJA = { presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } } as const;
/** El verbo de Phrasal viaja a su título: la pantalla solo se funde. */
const OPCIONES_FUNDIDO = { animation: 'fade', animationDuration: motionDuration.lento } as const;

const SCREEN_OPTIONS = {
  headerShown: false,
  contentStyle: { backgroundColor: color.bg },
  animation: 'slide_from_right',
} as const;

export { navigationRef };
