import React, { useEffect, useRef, useState, useEffectEvent, type ReactNode } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { BloqueVoz } from './BloqueVoz';
import { BotonesFrase } from './BotonesFrase';
import { FilaImagen } from './FilaImagen';
import { FraseHueco } from './FraseHueco';
import { Credito } from '@/shared/ui/Credito';
import { MarcoImagen } from '@/shared/ui/MarcoImagen';
import { PrecargaImagen } from '@/shared/ui/PrecargaImagen';
import { OptionButton, type OptionState } from '@/shared/ui/OptionButton';
import { PalabraVoladora } from './PalabraVoladora';
import { PistaEspanol } from './PistaEspanol';
import { TileBuilder } from './TileBuilder';
import { ZonaEscribir } from './ZonaEscribir';
import { Badge, RiskBadge } from '@/shared/ui';
import { answerMode, esLarga, instructionFor, promptFor } from '@/domain/exercise';
import { isCloseEnough } from '@/domain/texto';
import { color, font, motionDuration, radius, space, aparecer, desaparecer, tarjetaEntra, tarjetaSale, type WorldId } from '@/theme';
import type { RellenoHueco } from './FraseHueco';
import * as audio from '@/services/audio';
import type { StudyCard } from '@/types';
import { useEfectoResultado } from '@/shared/hooks/useEfectoResultado';
import { useDesfaseVentana, type Rect } from '@/shared/ui/fx/useDesfaseVentana';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { vistaVeredicto, type LugarOpcion } from '@/features/estudio/logic/opcionesVisibles';

/**
 * La tarjeta que se va sale hacia la izquierda con un fundido (`base`) y la nueva
 * entra desde la derecha (`lento`): una sola dirección, como pasar la página.
 * Con movimiento reducido no se desliza nada: la nueva aparece con un fundido y
 * la anterior se desvanece.
 */
const tarjetaEntraAnim = tarjetaEntra();
const tarjetaSaleAnim = tarjetaSale();
const tarjetaAparece = aparecer();
const tarjetaSeVa = desaparecer(motionDuration.rapido);

/**
 * Por debajo de esta altura de ventana (un teléfono de 640 dp) todo se aprieta:
 * huecos de 8 y opciones de 52. Por encima se queda holgado.
 */
const ALTURA_COMPACTA = 700;
/** La imagen, cuadrada como el arte, a la izquierda de la frase. */
const LADO_IMAGEN = 84;
/** Lo más ancho que arranca el hueco de Completar: la frase comparte renglón con la imagen. */
const TOPE_HUECO = 160;

interface Props {
  card: StudyCard;
  locked: boolean;
  chosen: string | null;
  autoAudio: boolean;
  onAnswer: (correct: boolean, elapsedMs: number, usedHint: boolean) => void;
  onChoose: (value: string) => void;
  /** Desde dónde (ventana, px) salen los cubitos si aciertas tocando una opción. */
  onOrigenAcierto?: (punto: { x: number; y: number }) => void;
  /** La imagen de la tarjeta que probablemente sigue: se decodifica por adelantado, sin verse. */
  siguienteImagen?: string | null;
  /** Justo debajo de lo que se toca: la explicación, ya contestada. */
  children?: ReactNode;
}

/**
 * La tarjeta de estudio. Renderiza los seis tipos de ejercicio.
 *
 * El cronómetro empieza cuando la tarjeta aparece y se lee al responder:
 * de ahí sale la calificación 4 contra 3 en SM-2. Se guarda en un ref
 * porque un state provocaría un render por segundo sin necesidad.
 */
export function StudyCardView({
  card,
  locked,
  chosen,
  autoAudio,
  onAnswer,
  onChoose,
  onOrigenAcierto,
  siguienteImagen = null,
  children,
}: Props) {
  const startedAt = useRef(Date.now());
  const compacto = useWindowDimensions().height < ALTURA_COMPACTA;
  // Se decide al aparecer: al responder, la frase deja de ser nueva, pero la etiqueta no cambia a media tarjeta.
  const [esNueva] = useState(card.state.ultimo_repaso === null);
  const etiqueta = esNueva ? 'Nueva' : 'Repaso';
  const tonoEtiqueta = esNueva ? 'accent' : 'warn';
  const [typed, setTyped] = useState('');
  // Bloquea el paso mientras suena el audio. En Escuchar y Dictado el
  // audio ES el ejercicio: dejar avanzar a media reproducción es dejar
  // responder sin haber oído la pregunta.
  const [sonando, setSonando] = useState(false);
  const [usedHint, setUsedHint] = useState(false);

  const prompt = promptFor(card);
  const modo = answerMode(card.kind);
  const isTyping = modo === 'type';

  // Con opciones cada `OptionButton` hace su efecto; al armar o escribir la
  // respuesta, la pieza es todo el bloque.
  const { estilo: estiloBloque, disparar } = useEfectoResultado();
  // Igual que la calificación: las opciones por igualdad; las fichas y el texto
  // escrito con la tolerancia de `isCloseEnough` (un typo aceptado es un acierto).
  const acierto =
    chosen !== null && (modo === 'choice' ? chosen === card.answer : isCloseEnough(chosen, card.answer));

  // Completar: la palabra tocada vuela de su opción al hueco. El vuelo es decoración; el
  // hueco se llena al llegar, o al calificar si no hubo vuelo (movimiento reducido o sin medir).
  const reducido = useMovimientoReducido();
  const esCompletar = card.kind === 'completar';
  const huecoRef = useRef<View>(null);
  // Ya contestada, la lista se desliza sola hasta la elegida y la correcta y les guarda lugar (check:rutina-veredicto).
  const listaRef = useRef<ScrollView>(null);
  const lugares = useRef<Record<string, LugarOpcion>>({});
  // El alto de la lista es estado: al contestar, la explicación la encoge y la vista se vuelve a calcular.
  const [altoLista, setAltoLista] = useState(0);
  const [altoMinimo, setAltoMinimo] = useState<number | null>(null);
  const { alAcomodar: acomodarCapa, desfase, ref: capaRef } = useDesfaseVentana();
  const [vuelo, setVuelo] = useState<{ palabra: string; de: Rect; a: Rect } | null>(null);
  const [aterrizo, setAterrizo] = useState(false);
  const larga = esLarga(prompt);
  const letra = larga ? font.size.lg : font.size.xxl;
  const anchoHueco = Math.min(TOPE_HUECO, Math.max(72, ...card.options.map((o) => o.length * letra * 0.55)));
  const relleno: RellenoHueco | null =
    esCompletar && aterrizo && chosen !== null ? { palabra: chosen, estado: acierto ? 'ok' : 'mal' } : null;
  useEffect(() => {
    if (!esCompletar || !locked || aterrizo) return;
    if (!reducido && vuelo) return;
    const t = setTimeout(() => setAterrizo(true), reducido ? 0 : motionDuration.lento);
    return () => clearTimeout(t);
  }, [esCompletar, locked, aterrizo, reducido, vuelo]);
  const efectoLocked = useEffectEvent(() => {
    // El teclado de Dictado y Escribir se va al calificar: la hoja del veredicto sube en su lugar.
    if (locked) Keyboard.dismiss();
    if (!locked || modo === 'choice') return;
    disparar(acierto ? 'acierto' : 'fallo');
    // Solo al bloquearse la tarjeta.
  });
  useEffect(() => efectoLocked(), [locked]);

  const mostrarVeredicto = useEffectEvent(() => {
    if (!locked || modo !== 'choice' || chosen === null) return;
    const vista = vistaVeredicto({ correcta: lugares.current[card.answer], elegida: lugares.current[chosen], visible: altoLista, hueco: space.sm });
    if (!vista) return;
    setAltoMinimo(vista.altoMinimo);
    requestAnimationFrame(() => listaRef.current?.scrollTo({ y: vista.y, animated: !reducido }));
  });
  useEffect(() => mostrarVeredicto(), [locked, chosen, altoLista]);

  // Id estable de la tarjeta. `card` es un objeto nuevo en cada
  // respuesta (el store lo reconstruye), así que depender de él directo
  // repetiría el audio al mostrar el feedback sin que la tarjeta haya
  // cambiado de verdad.
  const cardId = `${card.entry.id}:${card.kind}`;

  const efectoCardId = useEffectEvent(() => {
    // `typed` y `usedHint` ya arrancan vacíos: la tarjeta se vuelve a montar con cada una (key en StudyScreen).
    startedAt.current = Date.now();

    // En Escuchar y en Dictado el audio suena solo: el ejercicio es el
    // audio, y obligar a un toque extra antes de empezar solo estorba.
    const debeSonar =
      card.kind === 'escuchar' ||
      card.kind === 'dictado' ||
      (autoAudio && Boolean(card.entry.audio_en) && card.kind === 'reconocer');

    if (!debeSonar) return;

    // Retraso corto y cancelable: si la tarjeta cambia antes de que se
    // cumpla (otro salto rápido), el cleanup lo cancela y nunca llega a
    // sonar. Sin esto, cada salto disparaba su propio audio.play() sin
    // esperar a ver si el usuario ya iba de salida a la siguiente.
    const t = setTimeout(() => {
      void audio.play(card.entry.audio_en);
    }, 150);

    return () => clearTimeout(t);
  });
  useEffect(() => efectoCardId(), [cardId, autoAudio]);

  const handleChoice = (value: string) => {
    if (locked) return;
    onChoose(value);
    onAnswer(value === card.answer, Date.now() - startedAt.current, usedHint);
  };

  const handleSubmit = () => {
    if (locked || typed.trim().length === 0) return;
    onChoose(typed);
    onAnswer(
      isCloseEnough(typed, card.answer),
      Date.now() - startedAt.current,
      usedHint
    );
  };

  /**
   * Construir se califica con la misma tolerancia que Escribir. No hay
   * razón para ser más estricto aquí: el usuario ya demostró que sabe
   * el orden de las palabras, y marcarle mal un apóstrofo de una ficha
   * que la app misma le dio sería un error de la app, no suyo.
   */
  const handleTiles = (armado: string) => {
    if (locked) return;
    onChoose(armado);
    onAnswer(
      isCloseEnough(armado, card.answer),
      Date.now() - startedAt.current,
      usedHint
    );
  };

  /** La opción tocada dice dónde está: si es la correcta, de ahí salen los cubitos. */
  const alMedirOpcion = (opt: string, r: Rect) => {
    if (opt === card.answer) onOrigenAcierto?.({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
    if (esCompletar && !reducido) {
      huecoRef.current?.measureInWindow((x, y, width, height) =>
        setVuelo((v) => v ?? { palabra: opt, de: r, a: { x, y, width, height } })
      );
    }
  };

  const stateFor = (option: string): OptionState => {
    if (!locked) return chosen === option ? 'chosen' : 'idle';
    if (option === card.answer) return 'correct';
    if (option === chosen) return 'wrong';
    return 'dimmed';
  };

  const imagen = (
    <MarcoImagen
      path={card.entry.imagen}
      tinte={color.world[card.entry.mundo as WorldId]}
      mundo={card.entry.mundo}
      ancho={LADO_IMAGEN}
      alto={LADO_IMAGEN}
      style={styles.imagen}
    />
  );

  // Completar y Escribir: oír la frase dice la respuesta, así que cuenta como pista.
  const botonesConPista = <BotonesFrase entry={card.entry} alPedir={() => setUsedHint(true)} />;

  return (
    /*
     * La tarjeta blanca con lo que se pregunta y, debajo, lo que se toca. La
     * tarjeta no encoge: si algo no cabe, solo la zona de abajo se acorta y
     * scrollea (con la acción principal fija fuera del scroll).
     */
    <Animated.View
      entering={reducido ? tarjetaAparece : tarjetaEntraAnim}
      exiting={reducido ? tarjetaSeVa : tarjetaSaleAnim}
      style={[styles.wrap, compacto && styles.wrapCompacto]}
    >
      <View style={[styles.tarjeta, compacto && styles.tarjetaCompacta]}>
        <View style={styles.top}>
          <Badge label={etiqueta} tone={tonoEtiqueta} />
          <RiskBadge vulgaridad={card.entry.vulgaridad} />
          <Text style={styles.instruction} accessibilityRole="header">
            {instructionFor(card.kind)}
          </Text>
        </View>

        <View style={[styles.stage]}>
          {card.kind === 'escuchar' || card.kind === 'dictado' ? (
            <BloqueVoz entry={card.entry} variante="oido" dictado={card.kind === 'dictado'} imagen={imagen} />
          ) : card.kind === 'construir' ? (
            <BloqueVoz entry={card.entry} variante="pista" pista={prompt} imagen={imagen} />
          ) : card.kind === 'completar' ? (
            <View style={styles.conBotones}>
              <FilaImagen imagen={imagen}>
                <FraseHueco texto={prompt} relleno={relleno} huecoRef={huecoRef} anchoHueco={anchoHueco} larga={larga} />
              </FilaImagen>
              {botonesConPista}
            </View>
          ) : card.kind === 'escribir' ? (
            <View style={styles.conBotones}>
              <FilaImagen imagen={imagen}>
                <PistaEspanol texto={prompt} />
              </FilaImagen>
              {botonesConPista}
            </View>
          ) : (
            <BloqueVoz entry={card.entry} variante="frase" imagen={imagen} />
          )}
        </View>
        <Credito usuario={card.entry.credito} />
      </View>
      {/* Dentro del marco la imagen mide 1 dp menos por lado (su borde): la precarga usa ese tamaño. */}
      <PrecargaImagen path={siguienteImagen} ancho={LADO_IMAGEN - 2} alto={LADO_IMAGEN - 2} />

      {modo === 'tiles' ? (
        <Animated.View style={[styles.zona, estiloBloque]}>
          <TileBuilder
            key={`tiles-${card.entry.id}-${card.state.repeticiones}`}
            tiles={card.options}
            locked={locked}
            respuesta={card.answer}
            compacto={compacto}
            onSubmit={handleTiles}
          />
        </Animated.View>
      ) : isTyping ? (
        <ZonaEscribir
          typed={typed}
          setTyped={setTyped}
          locked={locked}
          acierto={acierto}
          dictado={card.kind === 'dictado'}
          usedHint={usedHint}
          estiloBloque={estiloBloque}
          onPista={() => {
            setUsedHint(true);
            setTyped(firstWords(card.answer));
          }}
          onRevisar={handleSubmit}
        />
      ) : (
        <ScrollView
          ref={listaRef}
          style={[styles.zona, altoMinimo ? { minHeight: Math.max(MINIMO_ZONA, altoMinimo) } : null]}
          onLayout={(e) => setAltoLista(e.nativeEvent.layout.height)}
          contentContainerStyle={styles.options}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          overScrollMode="never"
        >
          {card.options.map((opt, i) => (
            <View
              key={`${card.entry.id}-${opt}`}
              onLayout={(e) => void (lugares.current = { ...lugares.current, [opt]: { y: e.nativeEvent.layout.y, alto: e.nativeEvent.layout.height } })}
            >
              <OptionButton
                label={opt}
                index={i}
                state={stateFor(opt)}
                disabled={locked}
                compacta={compacto}
                alMedir={(r) => alMedirOpcion(opt, r)}
                vaciada={esCompletar && chosen === opt && vuelo !== null}
                onPress={() => handleChoice(opt)}
              />
            </View>
          ))}
        </ScrollView>
      )}

      {children}

      {esCompletar ? (
        <View ref={capaRef} collapsable={false} onLayout={acomodarCapa} pointerEvents="none" style={StyleSheet.absoluteFill}>
          {vuelo && !aterrizo ? (
            <PalabraVoladora
              palabra={vuelo.palabra}
              de={vuelo.de}
              a={vuelo.a}
              desfase={desfase}
              letra={letra}
              alTerminar={() => setAterrizo(true)}
            />
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

/** Da las dos primeras palabras como pista, no la respuesta entera. */
function firstWords(answer: string): string {
  const parts = answer.split(' ');
  return parts.slice(0, Math.min(2, parts.length - 1)).join(' ');
}

/** Lo menos que mide la zona de opciones cuando no cabe todo. */
const MINIMO_ZONA = 120;

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: space.md },
  wrapCompacto: { gap: space.sm },
  tarjeta: { flexShrink: 0, gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: color.cardVidrio },
  tarjetaCompacta: { gap: space.sm, padding: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // `flexShrink`: con una frase vulgar la insignia comparte la fila y la instrucción empujaba fuera a la insignia.
  instruction: {
    flexShrink: 1,
    marginLeft: 'auto',
    textAlign: 'right',
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.sm,
    color: color.textMuted,
  },
  stage: { flexShrink: 0 },
  conBotones: { gap: space.sm },
  imagen: { borderRadius: radius.md },
  // Lo que se toca: no crece, y si no cabe es lo único que se acorta (y scrollea).
  zona: { flexGrow: 0, flexShrink: 1, minHeight: MINIMO_ZONA },
  options: { gap: space.sm, paddingBottom: space.sm },
});
