import type { EscenarioHistoria } from '@/types/aventura';
import { conRutasDeAudio } from './escenariosRutas';

/* eslint-disable @typescript-eslint/no-var-requires */

const CARGADORES: readonly [string, () => unknown][] = [
  ['esc_01', () => require('@data/escenarios/esc_01.json')],
  ['esc_02', () => require('@data/escenarios/esc_02.json')],
  ['esc_03', () => require('@data/escenarios/esc_03.json')],
  ['esc_04', () => require('@data/escenarios/esc_04.json')],
  ['esc_05', () => require('@data/escenarios/esc_05.json')],
  ['esc_06', () => require('@data/escenarios/esc_06.json')],
  ['esc_07', () => require('@data/escenarios/esc_07.json')],
  ['esc_08', () => require('@data/escenarios/esc_08.json')],
  ['esc_09', () => require('@data/escenarios/esc_09.json')],
  ['esc_10', () => require('@data/escenarios/esc_10.json')],
  ['esc_11', () => require('@data/escenarios/esc_11.json')],
  ['esc_12', () => require('@data/escenarios/esc_12.json')],
  ['esc_13', () => require('@data/escenarios/esc_13.json')],
  ['esc_14', () => require('@data/escenarios/esc_14.json')],
  ['esc_15', () => require('@data/escenarios/esc_15.json')],
];

const cache = new Map<string, EscenarioHistoria | null>();

function cargarUno(id: string): EscenarioHistoria | null {
  if (cache.has(id)) return cache.get(id) ?? null;
  const entrada = CARGADORES.find(([clave]) => clave === id);
  if (!entrada) return null;
  try {
    const raw = entrada[1]();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      cache.set(id, null);
      return null;
    }
    const esc = raw as EscenarioHistoria;
    if (!esc.id || !Array.isArray(esc.actos) || !Array.isArray(esc.finales)) {
      cache.set(id, null);
      return null;
    }
    const conRutas = conRutasDeAudio(esc);
    cache.set(id, conRutas);
    return conRutas;
  } catch {
    cache.set(id, null);
    return null;
  }
}

/** Carga y devuelve todos los escenarios disponibles, en orden `esc_01`..`esc_15`. */
export function getEscenarios(): EscenarioHistoria[] {
  const lista: EscenarioHistoria[] = [];
  for (const [id] of CARGADORES) {
    const esc = cargarUno(id);
    if (esc) lista.push(esc);
  }
  return lista;
}

/** Devuelve un escenario por id (`esc_01`..`esc_15`), o null si falta o es inválido. */
export function getEscenario(id: string): EscenarioHistoria | null {
  return cargarUno(id);
}
