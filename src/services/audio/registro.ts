/**
 * El registro del audio: contadores, invariantes y los últimos eventos.
 *
 * Existe porque la falla de 1.3.1 («a los 2-3 minutos todo deja de sonar») no daba ni crash ni mensaje:
 * sin contadores no había forma de ver que lo que crecía eran los players nativos. Corre también en
 * release, es pura memoria (nada sale del teléfono) y lo lee la pantalla oculta de Diagnóstico de audio.
 *
 * Puro a propósito: lo carga `npm run check:audio` desde Node junto con el pool.
 */

/** Tope de players vivos a la vez (1 de voz + 4 de efectos). Rebasarlo es un error de programación. */
export const MAX_PLAYERS_VIVOS = 5;
/** Un oyente por player, nunca uno por reproducción. */
export const MAX_OYENTES_VIVOS = 5;
/** Los últimos eventos que se guardan para el reporte. */
export const TOPE_EVENTOS = 300;

export type TipoEvento =
  | 'player-creado'
  | 'player-liberado'
  | 'player-recreado'
  | 'pedida'
  | 'arranco'
  | 'fallo'
  | 'modo-audio'
  | 'mic-inicio'
  | 'mic-fin'
  | 'invariante'
  | 'nota';

export interface EventoAudio {
  /** Date.now(). */
  t: number;
  tipo: TipoEvento;
  detalle: string;
  pantalla: string | null;
}

export interface ContadoresAudio {
  playersCreados: number;
  playersLiberados: number;
  playersVivos: number;
  playersMaximo: number;
  oyentesVivos: number;
  oyentesMaximo: number;
  /** Reproducciones pedidas al servicio. */
  pedidas: number;
  /** Las que llegaron a playing=true dentro del tope de arranque. */
  arrancadas: number;
  /** Las que no arrancaron (el vigilante las dio por perdidas). */
  falladas: number;
  /** Veces que se recreó un player porque no arrancaba. */
  recreados: number;
  /** Fallas graves: ni el reintento ni rehacer el pool lo arreglaron. */
  graves: number;
  cambiosDeModo: number;
  micInicios: number;
  micFines: number;
  /** Veces que se rebasó MAX_PLAYERS_VIVOS o MAX_OYENTES_VIVOS. */
  invariantesRotas: number;
}

const c: ContadoresAudio = {
  playersCreados: 0,
  playersLiberados: 0,
  playersVivos: 0,
  playersMaximo: 0,
  oyentesVivos: 0,
  oyentesMaximo: 0,
  pedidas: 0,
  arrancadas: 0,
  falladas: 0,
  recreados: 0,
  graves: 0,
  cambiosDeModo: 0,
  micInicios: 0,
  micFines: 0,
  invariantesRotas: 0,
};

let eventos: EventoAudio[] = [];
let pantalla: string | null = null;

/** La navegación avisa qué pantalla se ve, para anotarla con cada evento. */
export function setPantalla(nombre: string | null): void {
  pantalla = nombre;
}

export function anotar(tipo: TipoEvento, detalle = ''): void {
  eventos.push({ t: Date.now(), tipo, detalle, pantalla });
  if (eventos.length > TOPE_EVENTOS) eventos = eventos.slice(-TOPE_EVENTOS);
}

function revisarInvariante(): void {
  if (c.playersVivos <= MAX_PLAYERS_VIVOS && c.oyentesVivos <= MAX_OYENTES_VIVOS) return;
  c.invariantesRotas++;
  anotar('invariante', `players=${c.playersVivos} oyentes=${c.oyentesVivos}`);
}

export function playerCreado(nombre: string): void {
  c.playersCreados++;
  c.playersVivos++;
  if (c.playersVivos > c.playersMaximo) c.playersMaximo = c.playersVivos;
  anotar('player-creado', nombre);
  revisarInvariante();
}

export function playerLiberado(nombre: string): void {
  c.playersLiberados++;
  c.playersVivos = Math.max(0, c.playersVivos - 1);
  anotar('player-liberado', nombre);
}

export function oyentePuesto(): void {
  c.oyentesVivos++;
  if (c.oyentesVivos > c.oyentesMaximo) c.oyentesMaximo = c.oyentesVivos;
  revisarInvariante();
}

export function oyenteQuitado(): void {
  c.oyentesVivos = Math.max(0, c.oyentesVivos - 1);
}

export function playerRecreado(nombre: string, motivo: string): void {
  c.recreados++;
  anotar('player-recreado', `${nombre}: ${motivo}`);
}

export function pedida(ruta: string): void {
  c.pedidas++;
  anotar('pedida', ruta);
}

export function arranco(ruta: string): void {
  c.arrancadas++;
  anotar('arranco', ruta);
}

export function fallo(ruta: string, motivo: string): void {
  c.falladas++;
  anotar('fallo', `${ruta}: ${motivo}`);
}

export function fallaGrave(detalle: string): void {
  c.graves++;
  anotar('fallo', `GRAVE ${detalle}`);
}

export function modoAplicado(detalle: string): void {
  c.cambiosDeModo++;
  anotar('modo-audio', detalle);
}

export function micInicio(): void {
  c.micInicios++;
  anotar('mic-inicio');
}

export function micFin(detalle: string): void {
  c.micFines++;
  anotar('mic-fin', detalle);
}

/** Copia de los contadores: la pantalla de diagnóstico no puede tocar los de verdad. */
export function contadores(): ContadoresAudio {
  return { ...c };
}

export function ultimosEventos(): EventoAudio[] {
  return [...eventos];
}

/** El reporte en texto plano, listo para pegar en un mensaje (botón «Copiar reporte»). */
export function reporte(cabeza: string): string {
  const n = contadores();
  const lineas = [
    cabeza,
    '',
    `players: creados ${n.playersCreados} · liberados ${n.playersLiberados} · vivos ${n.playersVivos} · máximo ${n.playersMaximo} (tope ${MAX_PLAYERS_VIVOS})`,
    `oyentes: vivos ${n.oyentesVivos} · máximo ${n.oyentesMaximo} (tope ${MAX_OYENTES_VIVOS})`,
    `reproducciones: pedidas ${n.pedidas} · arrancaron ${n.arrancadas} · fallaron ${n.falladas}`,
    `recreados ${n.recreados} · fallas graves ${n.graves} · invariantes rotas ${n.invariantesRotas}`,
    `modo de audio aplicado ${n.cambiosDeModo} veces · micrófono ${n.micInicios} inicios / ${n.micFines} fines`,
    '',
    `últimos ${eventos.length} eventos:`,
    ...eventos.map((e) => `${new Date(e.t).toISOString().slice(11, 23)} ${e.tipo} ${e.pantalla ?? '-'} ${e.detalle}`),
  ];
  return lineas.join('\n');
}

/** Solo para las pruebas y para el botón «Reiniciar contadores» del diagnóstico. */
export function reiniciar(): void {
  for (const k of Object.keys(c) as (keyof ContadoresAudio)[]) c[k] = 0;
  eventos = [];
}
