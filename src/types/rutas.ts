import type { NavigatorScreenParams } from '@react-navigation/native';
import type { Entry, JuegoId } from '@/types';
import type { DocLegal } from '@/types/legal';

/** Todas las rutas en un solo lugar, tipadas. */

export type RootStackParams = {
  Boot: undefined;
  Auth: undefined;
  Onboarding: undefined;
  Main: NavigatorScreenParams<MainTabParams> | undefined;

  /** `modo: 'nuevas'`: solo nuevas; `'rutina'`: rutina diaria de 10 frases. */
  Study: { packId?: string; modo?: 'nuevas' | 'rutina' } | undefined;

  Detail: { entryId: number };
  PackDetail: { packId: string };
  WorldDetail: { worldId: string };


  /* Juegos de la v3. Todos terminan en la misma pantalla de cierre,
     que es la que otorga estrellas y abre el siguiente. */
  /* Cada juego se abre en un nivel. Sin nivel arranca en el que sigue. */
  Niveles: { juego: JuegoId };
  Colmena: { nivel?: number } | undefined;
  Pares: { nivel?: number } | undefined;
  Caida: { nivel?: number } | undefined;
  Dulces: { nivel?: number } | undefined;
  GameEnd: {
    juego: JuegoId;
    rondas: number;
    aciertos: number;
    /** Si viene, la pantalla otorga estrellas y abre el siguiente. */
    nivel?: number;
  };

  EarMode: { packId?: string } | undefined;
  Pronunciation: { fonemaId?: string } | undefined;
  Contractions: undefined;
  Cazala: undefined;
  Errors: undefined;
  ErrorDetail: { errorId: string };

  MinimalPairs: { fonemaId?: string } | undefined;

  Gramatica: undefined;
  GramaticaTema: { temaId: string };

  Phrasal: undefined;
  /** `origen`: dónde estaba el verbo en la lista (coordenadas de la ventana), para que viaje hasta su título. */
  PhrasalVerbo: { verbo: string; origen?: { x: number; y: number; width: number; height: number } | null };
  Azar: undefined;
  Lecturas: undefined;
  Lectura: { lecturaId: string };

  Downloads: undefined;
  Settings: undefined;
  MiPerfil: undefined;
  AventuraMapa: undefined;
  Shadowing: undefined;
  /** Escenas de YouTube con subtítulo bilingüe: la lista y un clip. */
  Clips: undefined;
  Clip: { clipId: string };
  ConversacionVoz: undefined;
  Aventura: { escenarioId?: string } | undefined;
  PerfilRacha: undefined;
  Logros: undefined;
  /** Un texto legal empaquetado; también existe fuera de la sesión (entrada y onboarding). */
  LegalDoc: { doc: DocLegal };
  /** Confirmación de «Borrar cuenta y datos» (`cuenta`) o «Borrar todos mis datos» (`datos`). */
  Borrar: { modo: 'cuenta' | 'datos' };
  Stuck: undefined;
  Deck: undefined;
  Diagnostics: undefined;
  /** Pantalla oculta: 7 toques en la versión, en Ajustes → Acerca de. También en release. */
  DiagnosticoAudio: undefined;
  SfxSampler: undefined;
  ProbarVoz: undefined;
};

export type ExploreStackParams = {
  ExploreRoot: undefined;
};

export type PracticeStackParams = {
  PracticeRoot: undefined;
  Niveles: { juego: JuegoId };
  Pronunciation: { fonemaId?: string } | undefined;
  Contractions: undefined;
  Errors: undefined;
  Lecturas: undefined;
  Gramatica: undefined;
  GramaticaTema: { temaId: string };
  Phrasal: undefined;
  PhrasalVerbo: { verbo: string; origen?: { x: number; y: number; width: number; height: number } | null };
  Stuck: undefined;
  Deck: undefined;
};

export type SpeakStackParams = {
  SpeakRoot: undefined;
};

export type ProgressStackParams = {
  ProgressRoot: undefined;
  Settings: undefined;
  Niveles: { juego: JuegoId };
  Stuck: undefined;
  Deck: undefined;
};

export type MainTabParams = {
  Explore: NavigatorScreenParams<ExploreStackParams> | undefined;
  Practice: NavigatorScreenParams<PracticeStackParams> | undefined;
  Speak: NavigatorScreenParams<SpeakStackParams> | undefined;
  Progress: NavigatorScreenParams<ProgressStackParams> | undefined;
};

/** El destino que abre cada notificación, según el campo abre_en. */
export const NOTIF_TARGETS: Record<string, keyof RootStackParams> = {
  'P-02': 'Main',
  'P-05': 'Study',
  'P-12': 'Main',
  'P-13': 'Main',
  'P-21': 'Lecturas',
  'P-22': 'Errors',
  'P-23': 'Main',
  'P-24': 'Colmena',
  'P-25': 'Pares',
  'P-10b': 'MinimalPairs',
  'P-26': 'Caida',
  'P-27': 'Dulces',
};

export type EntryLike = Pick<Entry, 'id'>;
