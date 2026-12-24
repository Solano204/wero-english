/**
 * Las rutas de audio de los escenarios de Aventura, como módulo puro: la app las usa al cargar cada JSON y polly.mjs
 * para saber qué generar y dónde (scripts/check-escenarios-audio.mjs confirma que son las mismas).
 */
import { rutaEscenario } from '@/config/medios';
import type { EscenarioHistoria } from '@/types/aventura';

/** El escenario con cada audio en su ruta de la app (`aud/esc/...`). No toca los textos. */
export function conRutasDeAudio(esc: EscenarioHistoria): EscenarioHistoria {
  return {
    ...esc,
    actos: esc.actos.map((acto) => ({
      ...acto,
      nodos: acto.nodos.map((nodo) => ({
        ...nodo,
        audio: rutaEscenario(nodo.audio),
        opciones: nodo.opciones.map((op) => ({
          ...op,
          audio: rutaEscenario(op.audio),
          respuesta_audio: rutaEscenario(op.respuesta_audio),
        })),
      })),
    })),
    finales: esc.finales.map((fin) => ({ ...fin, audio: rutaEscenario(fin.audio) })),
  };
}

export interface FilaAudioEscenario {
  archivo: string;
  /** Lo que se dice: `texto_audio` si la frase trae anotaciones, si no lo mismo que se ve en pantalla. */
  texto: string;
  voz: string;
}

/** El audio de cada opción (JSON crudo): lo que el usuario va a decir, en la voz de Wero. Va aparte de los del personaje. */
export function filasAudioOpciones(esc: EscenarioHistoria): { archivo: string; texto: string }[] {
  return esc.actos.flatMap((acto) =>
    acto.nodos.flatMap((nodo) => nodo.opciones.map((op) => ({ archivo: rutaEscenario(op.audio), texto: op.texto })))
  );
}

/** Cada audio del escenario (JSON crudo) con su ruta, lo que se dice y la voz de quien habla. */
export function filasAudioEscenario(esc: EscenarioHistoria): FilaAudioEscenario[] {
  const filas: FilaAudioEscenario[] = [];
  for (const acto of esc.actos) {
    for (const nodo of acto.nodos) {
      filas.push({ archivo: rutaEscenario(nodo.audio), texto: nodo.texto_audio ?? nodo.texto, voz: acto.voz });
      for (const op of nodo.opciones) {
        filas.push({
          archivo: rutaEscenario(op.respuesta_audio),
          texto: op.respuesta_texto_audio ?? op.respuesta_texto,
          voz: acto.voz,
        });
      }
    }
  }
  for (const fin of esc.finales) {
    filas.push({ archivo: rutaEscenario(fin.audio), texto: fin.texto_audio ?? fin.texto, voz: esc.personaje.voz });
  }
  return filas;
}
