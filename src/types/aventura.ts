export type ActoId = 'a1' | 'a2a' | 'a2b' | 'a3a' | 'a3b';

export type FinalCual = 'bueno' | 'triste' | 'malo';

export type EstadoEscenario = 'sin_empezar' | 'en_curso' | 'terminado';

export interface EscenarioOpcion {
  texto: string;
  texto_es: string;
  /** Cómo suena lo que el usuario va a decir, con la voz de Wero (Matthew), no la del personaje. */
  audio: string;
  puntos: 2 | 0 | -2;
  respuesta_audio: string;
  respuesta_texto: string;
  respuesta_es: string;
  /** Lo que dice el audio cuando `respuesta_texto` trae anotaciones que no se leen en voz alta. */
  respuesta_texto_audio?: string;
}

export interface EscenarioNodo {
  id: string;
  audio: string;
  texto: string;
  texto_es: string;
  /** Lo que dice el audio cuando `texto` trae anotaciones que no se leen en voz alta. */
  texto_audio?: string;
  opciones: EscenarioOpcion[];
}

export interface EscenarioSiguiente {
  umbral: number;
  si_mayor: ActoId;
  si_menor: ActoId;
}

export interface EscenarioActo {
  id: ActoId;
  titulo: string;
  situacion: string;
  quien: string;
  voz: string;
  nodos: EscenarioNodo[];
  siguiente: EscenarioSiguiente | null;
}

export interface EscenarioFinal {
  cual: FinalCual;
  min: number;
  audio: string;
  texto: string;
  texto_es: string;
  texto_audio?: string;
  aprendizaje: string;
}

export interface EscenarioPersonaje {
  nombre: string;
  voz: string;
}

export interface EscenarioHistoria {
  id: string;
  titulo: string;
  nivel: string;
  tema: string;
  gancho: string;
  personaje: EscenarioPersonaje;
  actos: EscenarioActo[];
  finales: EscenarioFinal[];
}

export interface AvanceEscenario {
  escenarioId: string;
  estado: EstadoEscenario;
  actoId: ActoId;
  nodoIdx: number;
  puntos: number;
  pasosHechos: number;
  finalCual: FinalCual | null;
  actualizadoEn: number;
}
