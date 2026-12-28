import { create } from 'zustand';
import { guardarSinContestar, leerSinContestar } from '@/data/local/nuevasSinContestar';
import { marcarRutinaHecha, nuevaRutina } from '@/data/repos/rutina';
import { comunidadContestadaHoy, tomarNuevasComunidad } from '@/data/repos/comunidad';
import { countDue, countNew, getProximoRepaso, getVencidasApagadas, getDueCards, getListCards, getNewCards, upsertCardState } from '@/data/repos/tarjetas';
import { precargarOpcionesSesion } from '@/data/repos/distractores';
import { endSession, getNuevasHoy, getStreak, guardarAvance, startSession, touchStreak } from '@/data/repos/progreso';
import { nuevaSemilla } from '@/data/semilla/semillaAleatoria';
import { MAX_REINSERCIONES, armarSesion, filtroEstudio, type RepasosApagados } from '@/domain/cola';
import { StudySession, etiquetaRepaso, gradeFrom } from '@/domain/session';
import { FRASES_POR_LISTA } from '@/config/aprendizaje';
import type { ContentFilter, ListaEstudio, SessionSummary, StudyCard } from '@/types';
import * as audio from '@/services/audio';
import * as haptics from '@/services/haptics';
import { registrarFalla } from '@/services/fallas';

/**
 * `empty`: no hubo nada que armar (sin vencidas ni nuevas); `error`: no se pudo armar la sesión.
 * Ninguna de las dos deja a la pantalla sin qué mostrar: las dos tienen su estado final.
 */
type Phase = 'idle' | 'loading' | 'active' | 'finished' | 'empty' | 'error';

/** Lo que la pantalla necesita saber después de responder. */
export interface Feedback {
  correct: boolean;
  answer: string;
  nota: string | null;
  nextLabel: string;
}

interface SessionState {
  phase: Phase;
  card: StudyCard | null;
  /** La imagen de la tarjeta que probablemente sigue, para precargarla mientras se contesta la actual. */
  siguienteImagen: string | null;
  feedback: Feedback | null;
  summary: SessionSummary | null;
  done: number;
  goal: number;
  remaining: number;
  dueCount: number;
  /** Vencidas que quedaron al terminar la sesión completa. 0 si se salió antes. */
  pendientes: number;
  /** Aciertos seguidos dentro de la sesión. Muere al terminarla. */
  seguidas: number;
  /**
   * Aciertos totales de la sesión, no seguidos.
   *
   * `seguidas` se cae al primer fallo y eso está bien para una racha,
   * pero deja al usuario sin ningún número que solo suba. Este sube y no
   * baja: es lo que hace que fallar no borre lo que ya hiciste.
   */
  aciertos: number;
  /** Un salto o un continuar ya está en curso: ignora toques extra. */
  avanzando: boolean;
  /** Para el estado final: cuándo vuelve el próximo repaso (ms epoch) o null si no hay. */
  proximoRepaso: number | null;
  /** Para el estado final: frases nuevas que quedan en el catálogo con el filtro. */
  nuevasCatalogo: number;
  /** Para el estado final: repasos vencidos de niveles apagados en Ajustes. */
  apagadas: RepasosApagados[];
  /** La sesión en curso es la extra de «Aprender frases nuevas» (solo nuevas). */
  soloNuevas: boolean;
  enRutina: boolean;

  refreshCounts: (usuarioId: number, filter: ContentFilter) => Promise<void>;
  start: (
    usuarioId: number,
    filter: ContentFilter,
    meta: number,
    nuevasPorDia: number,
    opciones?: OpcionesSesion
  ) => Promise<void>;
  answer: (
    usuarioId: number,
    correct: boolean,
    elapsedMs: number,
    usedHint: boolean
  ) => Promise<void>;
  next: () => void;
  skip: () => void;
  finish: (usuarioId: number) => Promise<void>;
  reset: () => void;
}

/** De qué es la sesión. Sin nada, la normal: lo vencido y las nuevas de hoy. */
interface OpcionesSesion {
  soloNuevas?: boolean;
  rutina?: boolean;
  packId?: string;
  lista?: ListaEstudio;
}

type Cierre = Pick<SessionState, 'proximoRepaso' | 'nuevasCatalogo' | 'apagadas'>;
const SIN_CIERRE: Cierre = { proximoRepaso: null, nuevasCatalogo: 0, apagadas: [] };
const SIN_SESION = {
  phase: 'idle' as Phase,
  card: null,
  siguienteImagen: null,
  feedback: null,
  summary: null,
  done: 0,
  goal: 0,
  remaining: 0,
  pendientes: 0,
  seguidas: 0,
  aciertos: 0,
  avanzando: false,
  ...SIN_CIERRE,
  soloNuevas: false,
  enRutina: false,
};

let engine: StudySession | null = null;
let sesionId: number | null = null;
let filtroSesion: ContentFilter | null = null;
let rutinaDia: string | null = null;
let terminandoSesion = false;
/** Lo contestado se guarda aparte y en orden: la tarjeta no lo espera, el cierre sí. */
let avance: Promise<void> = Promise.resolve();

/**
 * Ventana en la que se ignoran toques repetidos de "Saltar"/"Siguiente".
 * Corta a propósito: que se sienta ágil, no un candado de un segundo.
 */
const AVANZAR_COOLDOWN_MS = 400;
let avanzarTimer: ReturnType<typeof setTimeout> | null = null;

function limpiarAvanzarTimer(): void {
  if (avanzarTimer) {
    clearTimeout(avanzarTimer);
    avanzarTimer = null;
  }
}

export const useSessionStore = create<SessionState>((set, get) => {
  /**
   * Marca que se está avanzando de tarjeta y lo sostiene por
   * AVANZAR_COOLDOWN_MS. Mientras dure, skip()/next() ignoran toques
   * extra y el botón "Saltar" (y "Siguiente" de FeedbackBand) se pueden
   * deshabilitar leyendo este mismo valor del store.
   */
  function marcarAvanzando(): void {
    set({ avanzando: true });
    limpiarAvanzarTimer();
    avanzarTimer = setTimeout(() => {
      set({ avanzando: false });
      avanzarTimer = null;
    }, AVANZAR_COOLDOWN_MS);
  }

  /** Pasa a la tarjeta que sigue; `antes` toca el motor primero (Saltar). Sin más tarjetas, la sesión termina. */
  function avanzar(antes?: (e: StudySession) => void): void {
    // Si ya se está procesando un avance, este toque se ignora: sin
    // esto, tocar "Siguiente" rápido podía disparar dos audios de
    // frase encimados de tarjetas distintas.
    if (!engine || get().avanzando) return;
    marcarAvanzando();
    // Corta lo que esté sonando ANTES de cambiar de tarjeta: si no, el
    // audio automático de la nueva se pone a competir con el de la
    // anterior, que es justo el síntoma reportado.
    audio.stop();
    antes?.(engine);
    const card = engine.current();
    if (!card) {
      set({ phase: 'finished', card: null, feedback: null, remaining: 0 });
      return;
    }
    set({ card, siguienteImagen: engine.imagenSiguiente(), feedback: null, remaining: engine.remaining });
  }

  /** Lo que dice el estado final: cuándo vuelve el próximo repaso y cuántas nuevas quedan en el catálogo. */
  async function datosDeCierre(
    usuarioId: number,
    filtro: ContentFilter
  ): Promise<Cierre> {
    try {
      const [proximoRepaso, nuevasCatalogo, apagadas] = await Promise.all([
        getProximoRepaso(usuarioId, filtro),
        countNew(usuarioId, filtro),
        getVencidasApagadas(usuarioId, filtro),
      ]);
      return { proximoRepaso, nuevasCatalogo, apagadas };
    } catch (e) {
      // El cierre se muestra igual, sin «próximo repaso» ni conteo; el fallo queda anotado.
      void registrarFalla(e, 'estudio:cierre');
      return SIN_CIERRE;
    }
  }

  /** Arma la sesión y la deja lista (o en `empty`). La llama `start`, que atrapa cualquier error. */
  async function armarYEmpezar(
    usuarioId: number,
    filter: ContentFilter,
    meta: number,
    nuevasPorDia: number,
    { soloNuevas, rutina, lista }: OpcionesSesion,
    packId?: string
  ): Promise<void> {
    const filtro = filtroEstudio(filter, packId);
    // Quien pide solo nuevas o un pack lo pidió a propósito: el tope diario de nuevas no le cierra la puerta.
    const sinTope = Boolean(soloNuevas) || packId !== undefined;
    filtroSesion = filtro;

    let due: Awaited<ReturnType<typeof getDueCards>>;
    let fresh: Awaited<ReturnType<typeof getNewCards>>;
    let metaSesion = meta;

    if (rutina) {
      const r = await nuevaRutina(usuarioId, filtro);
      due = r.due;
      fresh = r.fresh;
      rutinaDia = r.dia;
      metaSesion = due.length + fresh.length;
    } else if (lista) {
      rutinaDia = null;
      const cartas = await getListCards(usuarioId, lista, filter, FRASES_POR_LISTA);
      due = cartas.filter((c) => c.state.ultimo_repaso !== null);
      fresh = cartas.filter((c) => c.state.ultimo_repaso === null);
      metaSesion = cartas.length;
    } else {
      rutinaDia = null;
      const sal = nuevaSemilla();
      const excluir = await leerSinContestar(usuarioId);
      const armada = await armarSesion({
        size: meta,
        nuevasPorDia: sinTope ? meta : nuevasPorDia,
        yaHoy: sinTope ? 0 : Math.max(0, (await getNuevasHoy(usuarioId)) - (await comunidadContestadaHoy(usuarioId))),
        traerNuevas: (n) => getNewCards(usuarioId, filtro, n, sal),
        traerVencidas: soloNuevas ? async () => [] : (n) => getDueCards(usuarioId, filtro, n),
        excluir,
        idDe: (c) => c.entry.id,
      });
      // Las nuevas de la comunidad se suman a la meta: no le quitan lugar a nada.
      const comunidad = packId === undefined ? await tomarNuevasComunidad(usuarioId, filtro) : [];
      due = armada.due;
      fresh = [...armada.fresh, ...comunidad];
      metaSesion = meta + comunidad.length;
    }

    if (due.length + fresh.length === 0) {
      set({ phase: 'empty', card: null, remaining: 0, ...(await datosDeCierre(usuarioId, filtro)) });
      return;
    }

    const all = [...due, ...fresh];
    const { distractorMap, wordMap } = await precargarOpcionesSesion(all);

    engine = new StudySession({
      due,
      fresh,
      meta: metaSesion,
      maxReinserciones: MAX_REINSERCIONES,
      intercalar: true,
      distractorsFor: (e) => distractorMap.get(e.id) ?? [],
      wordDecoysFor: (e) => wordMap.get(e.id) ?? [],
    });

    sesionId = await startSession(usuarioId);

    const card = engine.current();
    const p = engine.progress;
    set({
      phase: 'active',
      card,
      siguienteImagen: engine.imagenSiguiente(),
      done: p.done,
      goal: p.goal,
      remaining: engine.remaining,
      feedback: null,
      seguidas: 0,
      aciertos: 0,
    });
  }

  return {
  ...SIN_SESION,
  dueCount: 0,

  refreshCounts: async (usuarioId, filter) => {
    const n = await countDue(usuarioId, filter);
    set({ dueCount: n });
  },

  start: async (usuarioId, filter, meta, nuevasPorDia, opciones) => {
    const soloNuevas = Boolean(opciones?.soloNuevas);
    const rutina = Boolean(opciones?.rutina);
    set({ phase: 'loading', feedback: null, summary: null, pendientes: 0, soloNuevas, enRutina: rutina });
    try {
      await armarYEmpezar(usuarioId, filter, meta, nuevasPorDia, { soloNuevas, rutina, lista: opciones?.lista }, opciones?.packId);
    } catch (err) {
      if (__DEV__) console.warn('[estudio] no se pudo armar la sesión', err);
      engine = null;
      rutinaDia = null;
      set({ phase: 'error', card: null, remaining: 0 });
    }
  },

  answer: async (usuarioId, correct, elapsedMs, usedHint) => {
    if (!engine) return;
    const card = get().card;
    if (!card) return;

    const grade = gradeFrom(correct, elapsedMs, usedHint);
    const res = engine.answer({ grade, correct, elapsedMs, usedHint });
    if (!res) return;

    // Antes del await: la celebración visual (StudyScreen.reaccion) se
    // dispara en el mismo tick que esta llamada, así que el sonido tiene
    // que salir aquí también, no después del viaje a SQLite de abajo,
    // o la tarjeta se ve festejando un instante antes de oírse.
    // Tras el efecto, la frase en inglés y luego en español, aciertes o no: oírla completa en los dos idiomas
    // es parte del repaso. «Siguiente» y «Saltar» la cortan (audio.stop() cambia el token de reproducción).
    if (correct) haptics.success();
    else haptics.failure();
    void audio.playRoundResultBilingue(correct, card.entry.audio_en, card.entry.audio_es);

    await upsertCardState(usuarioId, res.state);

    // La meta del día y la racha cuentan esta respuesta desde ya, aunque la app se cierre a media sesión.
    const [id, hasta] = [sesionId, engine?.summary(0)];
    if (id !== null && hasta) avance = avance.then(() => guardarAvance(id, usuarioId, hasta)).catch((e: unknown) => registrarFalla(e, 'estudio:avance'));

    const p = engine.progress;
    set({
      feedback: {
        correct,
        answer: card.answer,
        nota: card.entry.no_usar_cuando,
        nextLabel: etiquetaRepaso(res.state.intervalo, res.reinsertada),
      },
      done: p.done,
      goal: p.goal,
      remaining: engine.remaining,
      seguidas: engine.seguidas,
      aciertos: engine.aciertos,
    });
  },

  next: () => avanzar(),

  skip: () => avanzar((e) => e.skip()),

  finish: async (usuarioId) => {
    // Candado sincrónico: el botón físico de atrás a veces entrega el
    // evento dos veces seguidas antes de que la primera llamada llegue
    // a su primer await. Sin esto, las dos pasan el `if (!engine)` con
    // engine todavía vivo y touchStreak/endSession corren dos veces
    // (sesión contada doble) y `set({ phase: 'finished' })` dispara más
    // de una vez, lo que puede duplicar el goBack() de la pantalla.
    if (terminandoSesion) return;
    terminandoSesion = true;
    try {
      if (!engine) {
        set({ phase: 'finished' });
        return;
      }
      // Se detiene el sonido, pero el pool de players NO se destruye: son 5 fijos para toda la sesión
      // de la app, y recrearlos al salir de cada pantalla era justo la fuga de 1.3.1. La racha de
      // aciertos sí vuelve a 1: la siguiente sesión empieza de cero.
      audio.stop();
      audio.reiniciaRacha();
      await avance;

      // Opening a session and leaving is not studying: only an answer counts for the streak.
      if (engine.summary(0).total > 0) await touchStreak(usuarioId);
      const summary = engine.summary(await getStreak(usuarioId));
      const completa = engine.terminada;

      if (sesionId !== null) await endSession(sesionId, usuarioId, summary);

      await guardarSinContestar(usuarioId, engine.nuevasSinContestar());

      if (get().enRutina && completa && rutinaDia) {
        await marcarRutinaHecha(usuarioId, rutinaDia);
      }

      const pendientes = completa && filtroSesion ? await countDue(usuarioId, filtroSesion) : 0;
      const cierre = completa && filtroSesion ? await datosDeCierre(usuarioId, filtroSesion) : {};

      set({ phase: 'finished', summary, card: null, feedback: null, pendientes, ...cierre });
      engine = null;
      sesionId = null;
      rutinaDia = null;
    } finally {
      terminandoSesion = false;
    }
  },

  reset: () => {
    engine = null;
    sesionId = null;
    rutinaDia = null;
    limpiarAvanzarTimer();
    audio.stop();
    audio.reiniciaRacha();
    set(SIN_SESION);
  },
  };
});
