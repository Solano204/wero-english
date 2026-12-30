import type { NavigatorScreenParams } from '@react-navigation/native';
import type { Entry, JuegoId, ListaEstudio } from '@/types';
import type { DocLegal } from '@/types/legal';
import type { OrigenNota } from '@/types/notas';

/** Todas las rutas en un solo lugar, tipadas. */

export type RootStackParams = {
  Boot: undefined;
  Auth: undefined;
  Onboarding: undefined;
  Main: NavigatorScreenParams<MainTabParams> | undefined;

  /** `modo: 'nuevas'`: solo nuevas; `'rutina'`: rutina diaria de 10 frases; `lista`: solo las de Mi mazo o las atoradas. */
  Study: { packId?: string; modo?: 'nuevas' | 'rutina'; lista?: ListaEstudio } | undefined;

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

  /** Se abre desde Inicio: la racha y el botón de la gráfica. */
  Progress: undefined;
  Downloads: { /** Empieza «Descargar todo» al entrar (pidiendo el permiso si falta). */ descargar: true } | undefined;
  Settings: undefined;
  MiPerfil: undefined;
  AventuraMapa: undefined;
  Shadowing: undefined;
  /** «Repite en voz alta»: una frase y qué entendió el teléfono. */
  VozAlta: { /** Las de una conversación con Wero, ya corregidas; sin ellas, frases del catálogo. */ frases: { frase: string; nota: string }[] } | undefined;
  /** Escenas de YouTube con subtítulo bilingüe: la lista y un clip. */
  Clips: { /** Abre este clip al entrar (con su permiso), en la línea donde se quedó. */ abrir: { clipId: string; linea: number } } | undefined;
  /** `linea` (desde 1): empieza ahí y no al principio. */
  Clip: { clipId: string; linea?: number };
  /** `palabra`: la que se practica; sin ella, plática libre. */
  ConversacionVoz: { palabra: string } | undefined;
  /** Elegir la palabra o frase corta antes de practicarla con Wero. */
  PracticaPalabra: undefined;
  ConversacionesVoz: undefined;
  /** `inicio` es la identidad de la conversación en el historial. */
  ResumenVoz: { inicio: number };
  /** La hoja para reportar algo que dijo Wero. */
  ReportarWero: { respuesta: string; modo: 'libre' | 'palabra' };
  /** Los planes de paga y sus precios. */
  Planes: undefined;
  Aventura: { escenarioId?: string } | undefined;
  PerfilRacha: undefined;
  Logros: undefined;
  /** Un texto legal empaquetado; también existe fuera de la sesión (entrada y onboarding). */
  LegalDoc: { doc: DocLegal };
  /** Confirmación de «Borrar cuenta y datos» (`cuenta`) o «Borrar todos mis datos» (`datos`). */
  Borrar: { modo: 'cuenta' | 'datos' };
  /** El detalle de una nota. */
  Nota: { id: number };
  /** El editor completo: con `id`, una que ya existe; sin él, una en blanco. */
  NotaEditar: { id: number } | undefined;
  /** La hoja «Nota de esta frase»: se abre encima de donde se tocó el ícono, con el origen ya puesto. */
  NotaRapida: { origen: OrigenNota };
  Stuck: undefined;
  Deck: undefined;
  Diagnostics: undefined;
  /** Pantalla oculta: 7 toques en la versión, en Ajustes → Acerca de. También en release. */
  DiagnosticoAudio: undefined;
  SfxSampler: undefined;
  ProbarVoz: undefined;
};

/** Las cinco pestañas. Cada una es una sola pantalla: todo lo demás se abre encima, en la pila de RootStackParams. */
export type MainTabParams = {
  Inicio: undefined;
  Speak: undefined;
  Explore: undefined;
  Practice: undefined;
  Notas: undefined;
};

/** El destino que abre cada notificación, según el campo abre_en. */
export const NOTIF_TARGETS: Record<string, keyof RootStackParams> = {
  'P-02': 'Main',
  'P-05': 'Study',
  'P-12': 'Main',
  'P-13': 'Main',
  'P-22': 'Errors',
  'P-23': 'Main',
  'P-24': 'Colmena',
  'P-25': 'Pares',
  'P-10b': 'MinimalPairs',
  'P-26': 'Caida',
  'P-27': 'Dulces',
};

export type EntryLike = Pick<Entry, 'id'>;
