import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import { getEscenario } from '@/data/escenarios';
import {
  getAvanceEscenario,
  guardarAvanceEscenario,
  reiniciarEscenario,
} from '@/data/repos/aventura';
import { touchStreak } from '@/data/repos/progreso';
import {
  avanzarDecision,
  elegirFinal,
  estadoInicial,
  nodoActual,
} from '@/domain/aventura';
import { useAuthStore } from '@/estado/useAuthStore';
import { useCarga } from '@/shared/hooks/useCarga';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';
import type {
  AvanceEscenario,
  EscenarioFinal,
  EscenarioHistoria,
  EscenarioOpcion,
} from '@/types/aventura';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Mismas pausas por repetición que `useModoOido` (EarModeScreen). */
const PAUSA_RONDA_MS: readonly [number, number, number] = [1500, 1500, 2500];

export type FaseNodo =
  | 'personaje'
  | 'eligiendo'
  | 'respuesta'
  | 'shadowing'
  | 'final';

export interface EleccionActual {
  indice: number;
  opcion: EscenarioOpcion;
}

interface DatosIniciales {
  escenario: EscenarioHistoria | null;
  avanceInicial: AvanceEscenario | null;
}

export function useAventura(escenarioId: string) {
  const nav = useNavigation<Nav>();
  const user = useAuthStore((s) => s.user);

  const [avance, setAvance] = useState<AvanceEscenario | null>(null);
  const [fase, setFase] = useState<FaseNodo>('personaje');
  const [eleccion, setEleccion] = useState<EleccionActual | null>(null);
  const [pendiente, setPendiente] = useState<AvanceEscenario | null>(null);
  const [finalActual, setFinalActual] = useState<EscenarioFinal | null>(null);
  const [rondaShadow, setRondaShadow] = useState<1 | 2 | 3>(1);
  const [shadowActivo, setShadowActivo] = useState(true);
  const [shadowCompleto, setShadowCompleto] = useState(false);
  // The line the person has to repeat is playing: the repetition count waits for it.
  const [oyendo, setOyendo] = useState(false);

  const cicloRef = useRef(0);
  const vivoRef = useRef(true);
  const relojShadowRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const claveAudioNodoRef = useRef<string | null>(null);

  const limpiarShadow = useCallback(() => {
    if (relojShadowRef.current) {
      clearTimeout(relojShadowRef.current);
      relojShadowRef.current = null;
    }
  }, []);

  const detener = useCallback(() => {
    cicloRef.current++;
    limpiarShadow();
    setShadowActivo(false);
    audio.stop();
  }, [limpiarShadow]);

  useCortarAudioAlSalir(detener);

  useEffect(() => {
    vivoRef.current = true;
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') {
        detener();
      }
    });
    return () => {
      vivoRef.current = false;
      sub.remove();
      // detener() hace cicloRef.current++ con el valor actual, que es lo que
      // invalida la reproduccion viva al desmontar. cicloRef es un contador de
      // invalidacion, no una ref a un nodo: copiarlo al montar reintroduciria
      // ciclos viejos.
      detener();
    };
  }, [detener, limpiarShadow]);

  const carga = useCarga(
    async (): Promise<DatosIniciales> => {
      const escenario = getEscenario(escenarioId);
      if (!escenario || !user) return { escenario, avanceInicial: null };
      const guardado = await getAvanceEscenario(user.id, escenario.id);
      return {
        escenario,
        avanceInicial: guardado ?? estadoInicial(escenario.id),
      };
    },
    [user?.id, escenarioId]
  );

  // Sincroniza el estado local cuando carga el escenario por primera vez.
  useEffect(() => {
    const datos = carga.datos;
    if (!datos?.escenario || !datos.avanceInicial) return;
    claveAudioNodoRef.current = null;
    setAvance(datos.avanceInicial);
    setEleccion(null);
    setPendiente(null);
    if (datos.avanceInicial.estado === 'terminado') {
      setFinalActual(elegirFinal(datos.escenario.finales, datos.avanceInicial.puntos));
      setFase('final');
    } else {
      setFinalActual(null);
      setFase('personaje');
    }
  }, [carga.datos]);

  const escenario = carga.datos?.escenario ?? null;
  const turno = escenario && avance ? nodoActual(escenario, avance) : null;

  // Reproduce el audio de apertura de cada nodo (o pasa directo a opciones si falta el mp3).
  useEffect(() => {
    if (fase !== 'personaje' || !escenario || !avance || !turno) return;
    const clave = `${escenario.id}:${avance.actoId}:${turno.nodo.id}`;
    if (claveAudioNodoRef.current === clave) return;
    claveAudioNodoRef.current = clave;

    const ciclo = ++cicloRef.current;
    const vigente = () => vivoRef.current && cicloRef.current === ciclo;

    void (async () => {
      await audio.playAndWait(turno.nodo.audio);
      if (!vigente()) return;
      setFase((actual) => (actual === 'personaje' ? 'eligiendo' : actual));
    })();
  }, [fase, escenario, avance, turno]);

  // Cadencia de repetición en voz alta de EarModeScreen (rondas 1, 2 y 3 con pausa).
  useEffect(() => {
    limpiarShadow();
    if (fase !== 'shadowing' || !shadowActivo || shadowCompleto || oyendo) return;

    const espera = PAUSA_RONDA_MS[rondaShadow - 1] ?? 1500;
    relojShadowRef.current = setTimeout(() => {
      if (!vivoRef.current) return;
      if (rondaShadow < 3) {
        setRondaShadow((r) => (r < 3 ? ((r + 1) as 1 | 2 | 3) : 3));
      } else {
        setShadowCompleto(true);
        setShadowActivo(false);
      }
    }, espera);

    return limpiarShadow;
  }, [fase, rondaShadow, shadowActivo, shadowCompleto, oyendo, limpiarShadow]);

  const mostrarOpciones = () => {
    if (fase !== 'personaje') return;
    cicloRef.current++;
    audio.stop();
    setFase('eligiendo');
  };

  /** "Your turn": the line is heard first, and only then the three repetitions start. Without audio it starts at once. */
  const oirYRepetir = async (opcion: EscenarioOpcion, vigente: () => boolean) => {
    setOyendo(true);
    setFase('shadowing');
    await audio.playAndWait(opcion.audio ?? null);
    if (vigente()) setOyendo(false);
  };

  const elegirOpcion = async (indice: number, opcion: EscenarioOpcion) => {
    if (fase !== 'eligiendo' || !escenario || !avance) return;
    haptics.tapLight();

    const { siguiente, finalElegido } = avanzarDecision(escenario, avance, opcion);
    setEleccion({ indice, opcion });
    setPendiente(siguiente);
    setFinalActual(finalElegido);
    setRondaShadow(1);
    setShadowCompleto(false);
    setShadowActivo(true);
    setFase('respuesta');

    if (user) {
      void guardarAvanceEscenario(user.id, siguiente).catch(() => undefined);
      void touchStreak(user.id).catch(() => undefined);
    }

    const ciclo = ++cicloRef.current;
    const vigente = () => vivoRef.current && cicloRef.current === ciclo;

    await audio.playAndWait(opcion.respuesta_audio);
    if (!vigente()) return;
    await oirYRepetir(opcion, vigente);
  };

  const alternarShadow = () => {
    haptics.tapLight();
    if (shadowCompleto) {
      setRondaShadow(1);
      setShadowCompleto(false);
      setShadowActivo(true);
      return;
    }
    setShadowActivo((activo) => !activo);
  };

  const saltarARepetir = () => {
    if (fase !== 'respuesta' || !eleccion) return;
    const ciclo = ++cicloRef.current;
    audio.stop();
    setRondaShadow(1);
    setShadowCompleto(false);
    setShadowActivo(true);
    void oirYRepetir(eleccion.opcion, () => vivoRef.current && cicloRef.current === ciclo);
  };

  const siguienteNodo = () => {
    if (!pendiente || !escenario) return;
    haptics.tapLight();
    cicloRef.current++;
    limpiarShadow();
    audio.stop();
    setOyendo(false);

    const sig = pendiente;
    setPendiente(null);
    setEleccion(null);
    setAvance(sig);

    if (sig.estado === 'terminado') {
      const fin = finalActual ?? elegirFinal(escenario.finales, sig.puntos);
      setFinalActual(fin);
      setFase('final');
      if (fin?.audio) {
        void audio.playAndWait(fin.audio);
      }
      return;
    }

    claveAudioNodoRef.current = null;
    setFase('personaje');
  };

  const reiniciar = async () => {
    if (!escenario) return;
    haptics.tapLight();
    cicloRef.current++;
    limpiarShadow();
    audio.stop();
    setOyendo(false);
    claveAudioNodoRef.current = null;
    if (user) {
      await reiniciarEscenario(user.id, escenario.id);
    }
    setEleccion(null);
    setPendiente(null);
    setFinalActual(null);
    setRondaShadow(1);
    setShadowCompleto(false);
    setShadowActivo(true);
    setAvance(estadoInicial(escenario.id));
    setFase('personaje');
  };

  return {
    nav,
    carga,
    escenario,
    avance,
    turno,
    fase,
    eleccion,
    pendiente,
    finalActual,
    rondaShadow,
    shadowActivo,
    shadowCompleto,
    oyendo,
    mostrarOpciones,
    elegirOpcion,
    alternarShadow,
    saltarARepetir,
    siguienteNodo,
    reiniciar,
  };
}
