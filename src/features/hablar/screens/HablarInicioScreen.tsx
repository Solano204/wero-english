import React from 'react';
import { StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { leerMinutos } from '@/data/repos/minutosVoz';
import { textoMinutos } from '@/domain/conversacionVoz';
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
  // Si los minutos no se pueden leer, la tarjeta sale sin ese dato: la pantalla de Wero lo vuelve a pedir.
  const saldo = useCarga(() => (usuarioId === null ? Promise.resolve(null) : leerMinutos(usuarioId)), [usuarioId], { alEnfocar: true });
  const minutos = saldo.datos ? textoMinutos(saldo.datos) : saldo.estado === 'cargando' && saldo.demora ? 'Viendo tus minutos…' : undefined;

  return (
    <Screen scroll edges={['top']} style={styles.contenido}>
      <TituloGrande titulo="Hablar" subtitulo="Todo lo que se practica en voz alta" />
      <TarjetaModoHablar
        principal
        titulo="Hablar con Wero"
        detalle="Conversación libre con corrección al momento"
        estado={minutos}
        icono="microphone"
        onPress={() => nav.navigate('ConversacionVoz')}
      />
      <SectionTitle title="Más formas de practicar" variante="etiqueta" />
      <TarjetaModoHablar titulo="Repite en voz alta" detalle="Una frase, su pronunciación y Wero te dice qué entendió" icono="waveform" onPress={() => nav.navigate('VozAlta')} />
      <TarjetaModoHablar titulo="Shadowing" detalle="Repite al mismo tiempo que un nativo y compara tu voz" icono="repeat" onPress={() => nav.navigate('Shadowing')} />
      <TarjetaModoHablar titulo="Clips" detalle="Escenas reales de series con subtítulos en inglés y español" icono="play" tinte="oscuro" onPress={() => nav.navigate('Clips')} />
      <TarjetaModoHablar titulo="Aventura" detalle="15 historias donde lo que dices cambia el final" icono="explore" tinte="aviso" onPress={() => nav.navigate('AventuraMapa')} />
      <TarjetaModoHablar titulo="Di la palabra" detalle="Palabras que se pronuncian distinto a como se escriben" icono={ICONO_MODO.pares_minimos} onPress={() => nav.navigate('MinimalPairs', undefined)} />
    </Screen>
  );
}

const styles = StyleSheet.create({ contenido: { gap: space.md } });
