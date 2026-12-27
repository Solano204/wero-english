import React from 'react';
import { StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { leerMinutos } from '@/data/repos/minutosVoz';
import { leerPendientes } from '@/data/repos/seguir';
import { NOMBRE_MODO, textoMinutos } from '@/domain/conversacionVoz';
import { conteo } from '@/domain/texto';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { useAuthStore } from '@/estado/useAuthStore';
import { TarjetaModoHablar } from '@/features/hablar/components/TarjetaModoHablar';
import { useCarga } from '@/shared/hooks/useCarga';
import { ICONO_MODO } from '@/shared/navegacion/iconosModo';
import { Screen, TituloGrande } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

/** Pestaña Hablar: todo lo que se practica en voz alta, con Wero primero. */
export function HablarInicioScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const modoLimpio = useSettingsStore((s) => s.modoLimpio);
  // Si los minutos no se pueden leer, la tarjeta sale sin ese dato: la pantalla de Wero lo vuelve a pedir.
  const saldo = useCarga(() => (usuarioId === null ? Promise.resolve(null) : Promise.all([leerMinutos(usuarioId), leerMinutos(usuarioId, 'palabra')])), [usuarioId], { alEnfocar: true });
  const espera = saldo.estado === 'cargando' && saldo.demora ? 'Viendo tus minutos…' : undefined;
  const [libre, palabra] = saldo.datos ? saldo.datos.map(textoMinutos) : [espera, espera];

  const pendientes = useCarga(() => (usuarioId === null ? Promise.resolve(null) : leerPendientes(usuarioId, modoLimpio)), [usuarioId, modoLimpio], { alEnfocar: true }).datos;
  const clips = pendientes?.clipsAMedias ? conteo(pendientes.clipsAMedias, 'clip a medias', 'clips a medias') : undefined;

  return (
    <Screen scroll edges={['top']} style={styles.contenido}>
      <TituloGrande titulo="Hablar" subtitulo="Todo lo que se practica en voz alta" />
      <TarjetaModoHablar
        principal
        titulo={NOMBRE_MODO.libre}
        detalle="Habla con Wero de lo que quieras, con corrección al momento"
        estado={libre}
        icono="microphone"
        onPress={() => nav.navigate('ConversacionVoz')}
      />
      <TarjetaModoHablar
        principal
        titulo={NOMBRE_MODO.palabra}
        detalle="Elige una palabra o frase corta y Wero te ayuda a usarla"
        estado={palabra}
        icono="target"
        onPress={() => nav.navigate('PracticaPalabra')}
      />
      <SectionTitle title="Más formas de practicar" variante="etiqueta" />
      <TarjetaModoHablar titulo="Repite en voz alta" detalle="Una frase, su pronunciación y Wero te dice qué entendió" icono="waveform" onPress={() => nav.navigate('VozAlta')} />
      <TarjetaModoHablar titulo="Shadowing" detalle="Repite al mismo tiempo que un nativo y compara tu voz" icono="repeat" onPress={() => nav.navigate('Shadowing')} />
      <TarjetaModoHablar titulo="Clips" detalle="Escenas reales de series con subtítulos en inglés y español" icono="play" tinte="oscuro" estado={clips} onPress={() => nav.navigate('Clips')} />
      <TarjetaModoHablar titulo="Aventura" detalle="15 historias donde lo que dices cambia el final" icono="explore" tinte="aviso" estado={pendientes?.aventura ? `En curso: ${pendientes.aventura.titulo}` : undefined} onPress={() => nav.navigate('AventuraMapa')} />
      <TarjetaModoHablar titulo="Di la palabra" detalle="Palabras que se pronuncian distinto a como se escriben" icono={ICONO_MODO.pares_minimos} onPress={() => nav.navigate('MinimalPairs', undefined)} />
    </Screen>
  );
}

const styles = StyleSheet.create({ contenido: { gap: space.md } });
