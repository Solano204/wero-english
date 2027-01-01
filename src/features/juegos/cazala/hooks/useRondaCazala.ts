import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { PARTIDA_VACIA, RONDA_INICIAL, alternarMarca, partidaCazala, rondaCazala, sumarRonda } from '@/features/juegos/cazala/logic/ronda';
import { AccessibilityInfo, AppState, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { ItemMorph } from '@/features/juegos/cazala/components/FraseMorph';
import { useVozCaza } from '@/features/juegos/cazala/hooks/useVozCaza';
import { applyGameGrade, registrarPartida } from '@/data/repos/juegos';
import { itemsCazalaValidos, reduccionesDe } from '@/domain/cazala';
import { useAuthStore } from '@/estado/useAuthStore';
import { useSettingsStore } from '@/estado/useSettingsStore';
import { loadContent } from '@/data/contenido';
import { shuffle } from '@/domain/arreglos';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import type { RootStackParams } from '@/types/rutas';
import { conFinal } from '@/shared/utils/conFinal';
import { sinEsperar } from '@/services/fallas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Por debajo de este alto (dp) todo se aprieta: filas de 48 y huecos de 4. */
const ALTO_COMPACTO = 700;

/** Cuánto se bloquea «Siguiente» tras tocarlo, para no procesar dos toques. */
const AVANZAR_DEBOUNCE_MS = 400;

/** Cuántas reducciones hay que marcar para poder revisar. */
export const MARCAS = 3;

/**
 * Una ronda de Cázala: la frase, las seis opciones, las marcas, la revisión y el paso a la siguiente.
 * La pantalla solo la pinta.
 */
export function useRondaCazala() {
  const nav = useNavigation<Nav>();
  const content = useMemo(() => loadContent(), []);
  const porId = useMemo(() => new Map(content.cazalaEntradas.entries.map((e) => [e.id, e])), [content]);
  // Un dato roto (reducción que no suena en la frase, o regla gramatical
  // que no se puede "cazar") nunca debe llegar a una ronda jugable.
  const items = itemsCazalaValidos(content.contracciones.cazala, porId, (item, errores) => {
        if (__DEV__) console.warn(`[Cázala] ronda "${item.id}" descartada: ${errores.join('; ')}`);
      });

  const [idx, setIdx] = useState(0);
  const user = useAuthStore((st) => st.user);
  // marcando o revisada, con las reducciones marcadas (ver logic/ronda.ts).
  const [ronda, despachar] = useReducer(rondaCazala, RONDA_INICIAL);
  const picked = ronda.marcadas;
  const checked = ronda.fase === 'revisada';
  const [esperando, setEsperando] = useState(false);
  const [alturaHoja, setAlturaHoja] = useState(0);
  const esperaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // El candado de "Siguiente" de verdad: `esperando` solo deshabilita el
  // botón, y dos toques en el mismo cuadro todavía lo ven en false.
  const candadoAvanzar = useRef(false);
  // Las rondas revisadas de esta visita: al cerrar la pantalla se guardan como una partida (Progreso las cuenta).
  const partida = useRef(PARTIDA_VACIA);
  const usuarioRef = useRef(user);
  useLayoutEffect(() => {
    usuarioRef.current = user;
  }, [user]);
  const autoAudio = useSettingsStore((s) => s.autoAudio);
  const { height: alto } = useWindowDimensions();
  const compacta = alto < ALTO_COMPACTO;
  useCortarAudioAlSalir();

  const item = items[idx];
  // Las opciones de cada ronda, barajadas una sola vez al entrar. En estado y no al dibujar: el React Compiler no
  // promete guardar un cálculo, y aquí las opciones cambiaban de lugar con cada dibujado.
  const [ordenes] = useState(() => items.map((it) => shuffle(it.opciones)));
  const order = ordenes[idx] ?? [];
  const { voz, vozLenta, analisis, analisisLento, posRevision } = useVozCaza(item, checked, autoAudio);

  // Las tres reducciones en el orden en que suenan, las palabras de la frase que ocupan y el segundo en que suena cada una.
  const reducciones = useMemo(() => (item ? reduccionesDe(item, porId) : []), [item, porId]);
  const destacadas = useMemo(() => {
    const palabras = new Set<number>();
    for (const r of reducciones) {
      if (r.rango) for (let i = r.rango[0]; i <= r.rango[1]; i++) palabras.add(i);
    }
    return palabras;
  }, [reducciones]);
  const tiempos = useMemo(
    () => reducciones.map((r) => (r.rango ? (analisis?.palabras[r.rango[0]]?.inicio ?? 0) : 0)),
    [reducciones, analisis]
  );
  const morphs = useMemo<ItemMorph[]>(
    () =>
      reducciones
        .map((r, i) => ({ reducida: r.reducida, completa: r.completa, suena: r.suena, t: tiempos[i] ?? 0 }))
        .filter((m) => m.completa !== null || m.suena !== null),
    [reducciones, tiempos]
  );

  useEffect(() => {
    // Al salir de la pantalla o ir a segundo plano se corta la voz.
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') audio.stop();
    });
    return () => {
      sub.remove();
      audio.stop();
      const jugada = partidaCazala(partida.current);
      const usuario = usuarioRef.current;
      if (jugada && usuario) sinEsperar(registrarPartida(usuario.id, 'cazala', jugada.rondas, jugada.aciertos), 'juego:cazala-partida');
      if (esperaTimer.current) clearTimeout(esperaTimer.current);
    };
  }, []);

  // La ronda más reciente para `toggle`: así la función es la misma en toda la ronda y los renglones (memo) que no
  // cambian no se repintan al marcar otro.
  const rondaActual = useRef({ checked, picked });
  useLayoutEffect(() => {
    rondaActual.current = { checked, picked };
  }, [checked, picked]);
  const toggle = (id: number) => {
    const { checked, picked } = rondaActual.current;
    if (checked) return;
    const next = alternarMarca(picked, id, MARCAS);
    if (next === picked) return;
    haptics.selection();
    despachar({ tipo: 'marcar', marcadas: next });
    AccessibilityInfo.announceForAccessibility(`${next.length} de ${MARCAS} marcadas`);
  };

  const revisar = () => {
    if (!item || picked.length !== MARCAS) return;
    despachar({ tipo: 'revisar', marcas: MARCAS });
    const bien = picked.filter((p) => item.reducciones.includes(p)).length;
    const gano = bien === 3;
    partida.current = sumarRonda(partida.current, gano);
    if (gano) {
      haptics.success();
    } else {
      haptics.failure();
    }
    // Igual que Colmena y Caída: si autoAudio está prendido, la frase se
    // oye completa en inglés y luego en español, no solo en inglés.
    if (autoAudio) {
      void audio.playRoundResultBilingue(gano, item.audio, item.audio_es);
    } else {
      void audio.playRoundResult(gano, item.audio, false);
    }

    /*
     * Cázala también alimenta el progreso.
     *
     * Era el único juego que no lo hacía: se jugaba, se acertaba, y en
     * Progreso no se movía nada. Ahora cada reducción cuenta como lo que
     * es — una entrada del catálogo que reconociste de oído o no.
     *
     * Va como 'reconocer' y no como 'producir': marcarla en una lista es
     * más fácil que decirla en frío, y el motor SM-2 lo tiene que saber
     * o la frase se daría por dominada antes de tiempo.
     */
    if (user) {
      for (const id of item.reducciones) {
        sinEsperar(applyGameGrade(user.id, id, picked.includes(id), 0, 'reconocer'), 'juego:cazala');
      }
    }
  };

  const siguiente = () => {
    if (candadoAvanzar.current) return;
    candadoAvanzar.current = true;
    setEsperando(true);
    conFinal(() => {
      audio.stop();
      if (idx + 1 >= items.length) {
        nav.goBack();
        return;
      }
      despachar({ tipo: 'nuevaRonda' });
      setIdx((i) => i + 1);
    }, () => {
      // El candado se suelta siempre, aunque el cambio de ronda fallara.
      if (esperaTimer.current) clearTimeout(esperaTimer.current);
      esperaTimer.current = setTimeout(() => {
        candadoAvanzar.current = false;
        setEsperando(false);
      }, AVANZAR_DEBOUNCE_MS);
    });
  };

  return { nav, porId, items, idx, picked, checked, esperando, alturaHoja, setAlturaHoja, compacta, item, order, voz, vozLenta, analisis, analisisLento, posRevision, reducciones, destacadas, tiempos, morphs, toggle, revisar, siguiente };
}
