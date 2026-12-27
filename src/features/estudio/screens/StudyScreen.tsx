import React from 'react';
import { plural } from '@/domain/texto';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AvanceSesion, Button, ErrorCarga, Header, Screen } from '@/shared/ui';
import { FinDelDia } from '@/features/estudio/components/FinDelDia';
import { Confetti } from '@/shared/ui/feedback/Confetti';
import { Trozos } from '@/shared/ui/feedback/Trozos';
import { Explicacion, HojaVeredicto } from '@/features/estudio/components/HojaVeredicto';
import { DiffFrase } from '@/features/estudio/components/DiffFrase';
import { StudyCardView } from '@/features/estudio/components/StudyCardView';
import { Hueso, HuesoBoton, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { origenDeFrase } from '@/domain/notas';
import { loadContent } from '@/data/contenido';
import { answerMode } from '@/domain/exercise';
import { nivelSeguidas } from '@/domain/seguidas';
import { aparecerSubiendo, color, font, radius, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';
import { Cierre, useSesionEstudio } from '@/features/estudio/hooks/useSesionEstudio';

const lineaFinal = (c: Cierre) => `${c.aciertos} de ${c.total} ${plural(c.total, 'frase atinada', 'frases atinadas')}`;

/** De qué es esta sesión, con el nombre que lleva donde se abrió: el pack, la lista, solo nuevas, la rutina al azar o la del día. */
function tituloDe(params: RootStackParams['Study']): string {
  if (params?.packId) return loadContent().packs.packs.find((p) => p.id === params.packId)?.nombre ?? 'Estudiar';
  if (params?.lista) return params.lista === 'mazo' ? 'Mi mazo' : 'Se me atoran';
  if (params?.modo === 'nuevas') return 'Frases nuevas';
  return params?.modo === 'rutina' ? 'Rutina al azar' : 'Tu rutina de hoy';
}

/**
 * P-05, la sesión de estudio. La pantalla más importante de la app.
 *
 * Mantiene la pantalla encendida: una sesión de tres minutos con audio
 * puede pasar de los quince segundos de inactividad de Android y se
 * apaga a media tarjeta.
 */
export function StudyScreen() {
  const { reducido, nav, params, settings, phase, card, siguienteImagen, feedback, done, goal, seguidas, avanzando, skip, aciertos, pendientes, summary, proximoRepaso, nuevasCatalogo, apagadas, demoraSesion, huboEsqueleto, chosen, setChosen, hoja, mostrarFin, fin, reaccion, origenTrozos, setOrigenTrozos, otraSesion, seguirRepasando, aprenderNuevas, handleClose, handleAnswer, handleContinue } = useSesionEstudio();
  const titulo = tituloDe(params);

  if (phase === 'loading' || phase === 'idle' || demoraSesion) {
    return (
      <Screen transicionCarga={demoraSesion ? 'esqueleto' : undefined}>
        <Header title={titulo} onBack={() => nav.goBack()} iconoAtras="close" />
        {demoraSesion ? (
          <ProveedorEsqueleto etiqueta="Armando tu sesión" style={styles.esqueletoRaiz}>
            <Hueso width="100%" height={6} radius={radius.pill} />
            <View style={styles.esqueletoTarjeta}>
              <Hueso width={84} height={84} radius={radius.md} />
              <View style={styles.esqueletoTexto}>
                <Hueso width="85%" height={24} />
                <Hueso width="50%" height={16} />
              </View>
            </View>
            <View style={styles.esqueletoOpciones}>
              {Array.from({ length: 4 }, (_, i) => (
                <HuesoBoton key={i} size="lg" />
              ))}
            </View>
          </ProveedorEsqueleto>
        ) : null}
      </Screen>
    );
  }

  if (phase === 'error') {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} iconoAtras="close" />
        <ErrorCarga onReintentar={() => otraSesion(params?.modo === 'nuevas')} />
      </Screen>
    );
  }

  // Sin nada que repasar, o la sesión ya terminó: el estado final. Nunca una pantalla vacía.
  if (phase === 'empty' || (phase === 'finished' && mostrarFin)) {
    return (
      <Screen>
        <Confetti active={phase === 'finished' && Boolean(fin?.merece)} />
        <Header onBack={() => nav.goBack()} iconoAtras="close" />
        <FinDelDia
          resumen={phase === 'finished' ? summary : null}
          pendientes={phase === 'finished' ? pendientes : 0}
          proximoRepaso={proximoRepaso}
          nuevasCatalogo={nuevasCatalogo}
          apagadas={apagadas}
          dePack={params?.packId !== undefined}
          lista={params?.lista}
          onAjustes={() => nav.replace('Settings', undefined)}
          onSeguirRepasando={seguirRepasando}
          onAprenderNuevas={aprenderNuevas}
          onJugar={() => nav.popTo('Main', { screen: 'Practice' })}
          onFrasesSueltas={() => nav.replace('Azar', undefined)}
          onVolver={() => nav.goBack()}
        />
      </Screen>
    );
  }

  const conSeguidas = settings.mostrarSeguidas && nivelSeguidas(seguidas) > 0 ? ` · ${seguidas} seguidas` : '';
  const terminada = phase === 'finished';
  // Nunca en blanco: si por lo que sea no hay tarjeta y la sesión no terminó, queda la salida.
  if (!card && !terminada) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} iconoAtras="close" />
      </Screen>
    );
  }

  return (
    <Screen padded={false} style={styles.pantalla} transicionCarga={huboEsqueleto ? 'contenido' : undefined}>
      <Trozos disparo={reaccion.trozos} tinte={color.accent} y="46%" origen={origenTrozos ?? undefined} />
      <Confetti active={terminada && Boolean(fin?.merece)} />
      <View style={styles.top}>
        <Header
          title={titulo}
          subtitle={terminada ? undefined : `${Math.min(done + (feedback ? 0 : 1), goal)} de ${goal}${conSeguidas}`}
          onBack={() => void handleClose()}
          iconoAtras="close"
          right={
            // Ya contestada, sigue «Siguiente».
            feedback || terminada ? undefined : (
              <Button
                label="Saltar"
                variant="ghost"
                size="sm"
                disabled={avanzando}
                onPress={() => {
                  setChosen(null);
                  setOrigenTrozos(null);
                  skip();
                }}
                style={styles.saltar}
              />
            )
          }
        />
        {/* La tarjeta contestada sigue siendo la de ahora hasta «Siguiente». Al terminar se llena, aunque hayas saltado alguna. */}
        <AvanceSesion hechos={terminada ? goal : done - (feedback ? 1 : 0)} total={goal} />
      </View>

      <View style={styles.body}>
        {card ? (
          <StudyCardView
            key={`${card.entry.id}-${card.kind}`}
            card={card}
            locked={Boolean(feedback)}
            chosen={chosen}
            autoAudio={settings.autoAudio}
            onChoose={setChosen}
            onAnswer={handleAnswer}
            onOrigenAcierto={setOrigenTrozos}
            siguienteImagen={siguienteImagen}
          >
            {feedback ? (
              <Explicacion
                correct={feedback.correct}
                answer={feedback.answer}
                respuestaALaVista={feedback.correct && answerMode(card.kind) === 'choice'}
                explicacion={card.entry.note}
                nota={feedback.nota}
                repaso={feedback.nextLabel}
                frase={
                  // Dictado y Escribir: la frase con lo que faltó y lo que sobró marcado en su lugar.
                  !feedback.correct && answerMode(card.kind) === 'type' && chosen ? (
                    <DiffFrase dado={chosen} esperado={feedback.answer} />
                  ) : undefined
                }
                onDetail={() => nav.navigate('Detail', { entryId: card.entry.id })}
              />
            ) : null}
          </StudyCardView>
        ) : fin ? (
          <Animated.View
            entering={reducido ? undefined : aparecerSubiendo()}
            style={styles.finCentro}
            accessibilityLiveRegion="polite"
          >
            <Text style={styles.cierreTitulo}>Sesión terminada</Text>
            <Text style={styles.cierreLinea}>{lineaFinal(fin)}</Text>
          </Animated.View>
        ) : null}
      </View>

      {feedback && card ? (
        <HojaVeredicto avanzando={avanzando} entryId={card.entry.id} origen={origenDeFrase(card.entry)} onContinue={handleContinue} />
      ) : null}
      {hoja}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cierreTitulo: {
    fontFamily: font.family.heading,
    fontSize: font.size.xl,
    color: color.text,
    textAlign: 'center',
  },
  cierreLinea: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    textAlign: 'center',
    marginBottom: space.md,
  },
  finCentro: { flex: 1, justifyContent: 'center', gap: space.sm },
  top: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.md },
  saltar: { paddingHorizontal: space.sm },
  // Study has no tab bar and no footer: the band Screen keeps free at the bottom was empty and cut the fourth option.
  pantalla: { paddingBottom: 0 },
  body: { flex: 1, paddingHorizontal: space.lg, paddingBottom: space.sm },
  esqueletoRaiz: { flex: 1, gap: space.md },
  esqueletoTarjeta: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.cardVidrio },
  esqueletoTexto: { flex: 1, gap: space.sm },
  esqueletoOpciones: { gap: space.sm },
});
