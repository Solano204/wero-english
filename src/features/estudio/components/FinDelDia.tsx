import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AnuncioNativo, AvisoApagados, Button, OfertaPremio } from '@/shared/ui';
import { entreActividades } from '@/services/anuncios';
import type { RepasosApagados } from '@/domain/cola';
import type { ListaEstudio } from '@/types';
import { etiquetaProximoRepaso } from '@/domain/session';
import { aparecerSubiendo, color, font, space } from '@/theme';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { conteo } from '@/domain/texto';

interface Props {
  /** El resumen de la sesión que acaba de terminar; null si no hubo sesión (no había nada que repasar). */
  resumen: { total: number; correct: number; streak: number } | null;
  /** Vencidas que todavía quedan (una sesión completa que no alcanzó para todas). */
  pendientes: number;
  /** Cuándo vuelve el próximo repaso (ms epoch), o null si no hay ninguno programado. */
  proximoRepaso: number | null;
  /** Frases nuevas que quedan en el catálogo con los filtros actuales. */
  nuevasCatalogo: number;
  /** Repasos vencidos de niveles apagados en Ajustes. */
  apagadas: readonly RepasosApagados[];
  /** La sesión fue de un solo pack: los conteos son de ese pack, no de todo el día. */
  dePack: boolean;
  /** La sesión fue de una lista de la persona: solo se dice cómo le fue y se vuelve a ella. */
  lista?: ListaEstudio;
  onAjustes: () => void;
  onSeguirRepasando: () => void;
  onAprenderNuevas: () => void;
  onJugar: () => void;
  onFrasesSueltas: () => void;
  onVolver: () => void;
}

/**
 * El final de Estudiar, cuando la sesión se acabó o no había nada que armar. Nunca una pantalla
 * vacía: dice qué se hizo, cuándo vuelven los repasos y qué se puede hacer ahora. Con el tono de
 * siempre: sin exclamaciones y sin celebrar de más (la fiesta, si toca, es el confeti de la sesión).
 *
 * Una sola acción principal: seguir repasando si quedan vencidas; si no, aprender frases nuevas si
 * quedan en el catálogo; si tampoco, Frases sueltas.
 */
export function FinDelDia({
  resumen,
  pendientes,
  proximoRepaso,
  nuevasCatalogo,
  apagadas,
  dePack,
  lista,
  onAjustes,
  onSeguirRepasando,
  onAprenderNuevas,
  onJugar,
  onFrasesSueltas,
  onVolver,
}: Props) {
  const reducido = useMovimientoReducido();
  const [premio, setPremio] = useState(false);
  const cerrarPremio = useCallback(() => setPremio(false), []);
  const quedan = pendientes > 0;
  const sinNuevas = nuevasCatalogo === 0;
  const linea = resumen && resumen.total > 0 ? (
    <Text style={styles.linea}>
      {`${conteo(resumen.total, 'frase repasada', 'frases repasadas')} · ${conteo(resumen.correct, 'acierto')} · racha de ${conteo(resumen.streak, 'día')}`}
    </Text>
  ) : null;
  // Only after having practiced: opening Estudiar with nothing to review is not finishing an activity.
  const anuncio = resumen ? <AnuncioNativo onPremio={() => setPremio(true)} /> : null;
  const oferta = resumen ? <OfertaPremio visible={premio} onCerrar={cerrarPremio} /> : null;
  const alSalir = (ir: () => void) => () => (resumen ? entreActividades(ir) : ir());

  if (lista) {
    return (
      <Animated.View entering={reducido ? undefined : aparecerSubiendo()} style={styles.flex} accessibilityLiveRegion="polite">
        <ScrollView contentContainerStyle={styles.raiz}>
        <View style={styles.textos}>
          <Text style={styles.titulo} accessibilityRole="header">
            {linea ? 'Sesión terminada' : 'No hay frases que repasar'}
          </Text>
          {linea}
        </View>
        {anuncio}
        <Button label={lista === 'mazo' ? 'Volver a mi mazo' : 'Volver a Se me atoran'} onPress={alSalir(onVolver)} full size="lg" />
        </ScrollView>
        {oferta}
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={reducido ? undefined : aparecerSubiendo()}
      style={styles.flex}
      accessibilityLiveRegion="polite"
    >
      <ScrollView contentContainerStyle={styles.raiz}>
      <View style={styles.textos}>
        <Text style={styles.titulo} accessibilityRole="header">
          {quedan || dePack ? 'Sesión terminada' : 'Terminaste por hoy'}
        </Text>
        {linea}
        {quedan ? (
          <Text style={styles.linea}>{`Te quedan ${conteo(pendientes, 'repaso', 'repasos')} ${dePack ? 'de este pack' : 'para hoy'}.`}</Text>
        ) : proximoRepaso !== null ? (
          <Text style={styles.linea}>{`Tus próximos repasos${dePack ? ' de este pack' : ''}: ${etiquetaProximoRepaso(proximoRepaso)}.`}</Text>
        ) : null}
        {!quedan && sinNuevas ? (
          <Text style={styles.linea}>
            {`Ya viste todas las frases ${dePack ? 'de este pack' : 'del catálogo'} con tus filtros actuales. Puedes seguir con Frases sueltas o con un juego.`}
          </Text>
        ) : null}
        <AvisoApagados apagados={apagadas} onAjustes={onAjustes} />
      </View>
      {anuncio}

      <View style={styles.acciones}>
        {quedan ? (
          <Button label={`Seguir repasando (${pendientes})`} onPress={alSalir(onSeguirRepasando)} full size="lg" />
        ) : sinNuevas ? (
          <Button label="Frases sueltas" onPress={alSalir(onFrasesSueltas)} full size="lg" />
        ) : (
          <Button label="Aprender frases nuevas" onPress={alSalir(onAprenderNuevas)} full size="lg" />
        )}
        <Button label="Jugar" variant="secondary" onPress={alSalir(onJugar)} full />
        <Button label="Volver" variant="ghost" onPress={onVolver} full />
      </View>
      </ScrollView>
      {oferta}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  raiz: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.xl },
  textos: { gap: space.sm },
  titulo: {
    fontFamily: font.family.heading,
    fontSize: font.size.xl,
    color: color.text,
    textAlign: 'center',
  },
  linea: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    lineHeight: font.size.md * 1.5,
    color: color.textMuted,
    textAlign: 'center',
  },
  acciones: { gap: space.sm },
});
