import type {
  ActoId,
  AvanceEscenario,
  EscenarioActo,
  EscenarioFinal,
  EscenarioHistoria,
  EscenarioNodo,
  EscenarioOpcion,
} from '@/types/aventura';

/** Tres actos jugados por partida, de 8 nodos cada uno. */
export const TOTAL_PASOS_ESCENARIO = 24;

/**
 * La imagen de escena de un acto: una por acto (15 escenarios × 5 actos). Es la única definición del nombre:
 * el archivo va en assets/img/aventura/<escenario>_<acto>.webp (p. ej. esc_01_a2b.webp).
 */
export function rutaImagenActo(escenarioId: string, actoId: ActoId): string {
  return `img/aventura/${escenarioId}_${actoId}.webp`;
}

/** Estado inicial cuando se arranca un escenario desde el principio. */
export function estadoInicial(escenarioId: string, now = Date.now()): AvanceEscenario {
  return {
    escenarioId,
    estado: 'en_curso',
    actoId: 'a1',
    nodoIdx: 0,
    puntos: 0,
    pasosHechos: 0,
    finalCual: null,
    actualizadoEn: now,
  };
}

/** Número de acto visible para el usuario (1, 2 o 3). */
export function numeroActo(actoId: ActoId): 1 | 2 | 3 {
  if (actoId === 'a1') return 1;
  if (actoId === 'a2a' || actoId === 'a2b') return 2;
  return 3;
}

/** Devuelve el acto correspondiente a `actoId`, o null si no existe en el escenario. */
export function actoActual(escenario: EscenarioHistoria, actoId: ActoId): EscenarioActo | null {
  return escenario.actos.find((a) => a.id === actoId) ?? null;
}

/** Devuelve el acto y nodo actuales del avance, o null si está terminado o fuera de rango. */
export function nodoActual(
  escenario: EscenarioHistoria,
  avance: AvanceEscenario
): { acto: EscenarioActo; nodo: EscenarioNodo } | null {
  if (avance.estado === 'terminado') return null;
  const acto = actoActual(escenario, avance.actoId);
  if (!acto) return null;
  const nodo = acto.nodos[avance.nodoIdx];
  if (!nodo) return null;
  return { acto, nodo };
}

/**
 * Selecciona el desenlace acorde al total acumulado usando los umbrales `min`
 * definidos en `finales` (+25 bueno, +6 triste, <= +5 malo).
 */
export function elegirFinal(finales: EscenarioFinal[], puntos: number): EscenarioFinal | null {
  if (finales.length === 0) return null;
  const ordenados = [...finales].sort((a, b) => b.min - a.min);
  for (const fin of ordenados) {
    if (puntos >= fin.min) return fin;
  }
  return ordenados[ordenados.length - 1] ?? null;
}

export interface ResultadoDecision {
  siguiente: AvanceEscenario;
  cambioActo: boolean;
  finalElegido: EscenarioFinal | null;
}

/**
 * Aplica los puntos de la opción elegida y calcula el siguiente nodo, la rama del
 * siguiente acto (`siguiente.umbral`) o el final definitivo al cerrar el Acto 3.
 */
export function avanzarDecision(
  escenario: EscenarioHistoria,
  avance: AvanceEscenario,
  opcion: EscenarioOpcion,
  now = Date.now()
): ResultadoDecision {
  const puntos = avance.puntos + opcion.puntos;
  const pasosHechos = avance.pasosHechos + 1;
  const acto = actoActual(escenario, avance.actoId);

  if (!acto) {
    const fin = elegirFinal(escenario.finales, puntos);
    return {
      siguiente: {
        ...avance,
        estado: 'terminado',
        puntos,
        pasosHechos,
        finalCual: fin?.cual ?? null,
        actualizadoEn: now,
      },
      cambioActo: false,
      finalElegido: fin,
    };
  }

  const siguienteIdx = avance.nodoIdx + 1;
  if (siguienteIdx < acto.nodos.length) {
    return {
      siguiente: {
        ...avance,
        estado: 'en_curso',
        nodoIdx: siguienteIdx,
        puntos,
        pasosHechos,
        finalCual: null,
        actualizadoEn: now,
      },
      cambioActo: false,
      finalElegido: null,
    };
  }

  if (acto.siguiente) {
    const nextActoId =
      puntos >= acto.siguiente.umbral ? acto.siguiente.si_mayor : acto.siguiente.si_menor;
    return {
      siguiente: {
        ...avance,
        estado: 'en_curso',
        actoId: nextActoId,
        nodoIdx: 0,
        puntos,
        pasosHechos,
        finalCual: null,
        actualizadoEn: now,
      },
      cambioActo: true,
      finalElegido: null,
    };
  }

  const fin = elegirFinal(escenario.finales, puntos);
  return {
    siguiente: {
      ...avance,
      estado: 'terminado',
      puntos,
      pasosHechos,
      finalCual: fin?.cual ?? null,
      actualizadoEn: now,
    },
    cambioActo: false,
    finalElegido: fin,
  };
}
