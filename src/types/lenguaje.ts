/* ---------- phrasal_verbs.json ---------- */

export interface PhrasalVerb {
  id: number;
  verbo: string;
  particula: string;
  /** "get up", ya armado. */
  frase: string;
  significado: string;
  ejemplo: string;
  traduccion: string;
  /** Mismo criterio que el catálogo: 0 limpio, 1 cuidado, 2 fuerte. */
  vulgaridad: 0 | 1 | 2;
  /** Si admite objeto en medio: turn it on. */
  separable: boolean;
  nota: string;
  /** A diferencia del catálogo, aquí las 207 entradas siempre traen sus seis audios. */
  audio_frase: string;
  audio_frase_lento: string;
  audio_significado: string;
  audio_ejemplo: string;
  audio_ejemplo_lento: string;
  audio_traduccion: string;
  /** Dos ejemplos por forma: [0] presente simple, [1] pasado simple. */
  formas: Record<TipoForma, [PhrasalEjemplo, PhrasalEjemplo]>;
  /** Seis, uno por tiempo, siempre en el orden de TiempoPhrasal. */
  tiempos: PhrasalTiempo[];
  errores: PhrasalError[];
  /** Con qué se confunde, en una línea. */
  se_confunde: string;
}

export interface PhrasalEjemplo {
  en: string;
  /** Texto en pantalla, sin audio. */
  es: string;
  /** aud/phrasal/{id}_{codigo}_en.mp3 */
  audio: string;
  /** La traducción hablada: aud/phrasal/{id}_{codigo}_es.mp3 */
  audio_es: string;
  /** Correcto pero casi nadie lo dice: la app puede bajarlo de prioridad. */
  poco_comun?: boolean;
}

export type TiempoPhrasal =
  | 'Presente continuo'
  | 'Pasado continuo'
  | 'Presente perfecto'
  | 'Futuro con will'
  | 'Futuro con going to'
  | 'Condicional';

export interface PhrasalTiempo extends PhrasalEjemplo {
  nombre: TiempoPhrasal;
}

export interface PhrasalError {
  mal: string;
  bien: string;
  porque: string;
  /** Cómo suena lo correcto: aud/phrasal/{id}_err{n}_en.mp3 */
  audio_bien: string;
}

export interface PhrasalGrupo {
  verbo: string;
  cuantos: number;
  ids: number[];
}

/**
 * assets/data/confusiones_voz.json: palabras que suenan exactamente igual que una palabra de un par mínimo (homófonos
 * del CMU Pronouncing Dictionary), por par. Si el reconocedor escribe una, cuenta como la palabra a la que suena igual.
 */
export interface ConfusionesVozFile {
  version: number;
  fuente: string;
  nota: string;
  /** Clave: las dos palabras del par en minúsculas, en orden alfabético, unidas con «|». Valor: palabra → variantes. */
  pares: Record<string, Record<string, string[]>>;
}

export interface PhrasalFile {
  version: number;
  total: number;
  nota: string;
  grupos: PhrasalGrupo[];
  verbos: PhrasalVerb[];
}

/* ---------- gramatica.json ---------- */

/**
 * Un tema de gramática.
 *
 * La forma del objeto es la forma de la explicación, y eso es a
 * propósito: cada tema tiene que responder cuatro preguntas en orden —
 * qué es, cuándo se usa, cómo se arma y en qué te vas a equivocar.
 *
 * `errores` no es un adorno. Está en todos los temas porque el
 * error del hispanohablante es el contenido más útil que hay: nadie
 * busca "present perfect", la gente busca por qué le corrigieron.
 */
export interface GramaticaTema {
  id: string;
  /** Clave del bloque al que pertenece. */
  bloque: string;
  titulo: string;
  /** Una línea que da ganas de abrirlo. */
  gancho: string;
  /** 1 a 5. */
  nivel: number;
  /** Abierto sin anuncio. Es del tema, no de su posición en el bloque. */
  gratis: boolean;
  /** Qué es, en dos o tres frases. */
  idea: string;
  /** Cuándo se usa. */
  cuando: string;
  /** Cómo se arma. Admite **negritas** con dobles asteriscos. */
  formula: string;
  /** En v3 son 8–12. */
  ejemplos: GramaticaEjemplo[];
  /** Nota extra. Puede faltar. */
  ojo?: string | null;
  /** Comparación entre dos formas parecidas. Puede faltar. */
  contraste?: string | null;
  /* ---- v3: un tema es v3 si trae `formas`; cada campo puede faltar y la pantalla lo salta ---- */
  /** `voz` es lo que se graba cuando no es lo mismo que se lee («book → books»). */
  usos?: { nombre: string; ejemplo: string; ejemplo_es?: string; audio?: string; voz?: string }[];
  formas?: Partial<Record<TipoForma, GramaticaForma>>;
  cortas?: { pregunta: string; si: string; no: string; audio_pregunta?: string; audio_si?: string; audio_no?: string }[];
  formacion?: { regla: string; ejemplo: string; audio?: string; voz?: string }[];
  errores?: { mal: string; bien: string; por_que: string; audio_bien?: string }[];
  al_hablar?: string[];
  se_confunde?: { con: string; como: string }[];
  ejercicios?: GramaticaEjercicio[];
  /** Qué quieren decir las frases en inglés que citan las explicaciones del tema. */
  glosas?: GramaticaGlosa[];
}

export interface GramaticaGlosa {
  en: string;
  es: string;
}

/** Una palabra que se escribe muy distinto de como suena. */
export interface PalabraDificil {
  palabra: string;
  ipa: string;
  audio: string;
}

/** `audio` is the stored path (aud/gram/...), never derived from position. */
export interface GramaticaEjemplo {
  en: string;
  es: string;
  audio?: string;
  /** La traducción hablada. */
  audio_es?: string;
}

export type TipoForma = 'afirmativa' | 'negativa' | 'interrogativa';

/** Una persona (o un auxiliar) con cada una de sus formas: la completa y las contraídas, cada una con su audio. */
export interface GramaticaPersona {
  /** Rótulo del grupo que empieza en este renglón («Con verbo irregular»). */
  grupo?: string;
  formas: { texto: string; audio: string }[];
}

export interface GramaticaForma {
  formula: string;
  tabla: { sujeto: string; forma: string; audio?: string; voz?: string }[];
  /** Todas las personas escritas, un botón por forma. Si viene, se pinta en lugar de `tabla`. */
  personas?: GramaticaPersona[];
  ejemplos: GramaticaEjemplo[];
  nota?: string;
}

/** `hueco` marca cada respuesta con ______; si la respuesta trae « / », son varios huecos en orden. */
export interface GramaticaEjercicio {
  pide: string;
  hueco: string;
  respuesta: string;
}

export interface GramaticaBloque {
  nombre: string;
  resumen: string;
}

export interface GramaticaFile {
  version: number;
  bloques: Record<string, GramaticaBloque>;
  dificiles?: PalabraDificil[];
  temas: GramaticaTema[];
}
