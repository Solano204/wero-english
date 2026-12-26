import { useEffect, useState } from 'react';
import { todosLosClips } from '@/data/clips';
import { loadContent } from '@/data/contenido';
import { searchEntries } from '@/data/repos/frases';
import { clipsVisibles } from '@/domain/clips';
import { origenDeError, origenDeFrase, origenDeLinea, origenDeTema } from '@/domain/notas';
import { normalizeAnswer } from '@/domain/texto';
import { useSettingsStore } from '@/estado/useSettingsStore';
import type { OrigenNota } from '@/types/notas';

const ESPERA_MS = 150;
const MINIMO_LETRAS = 2;
/** Pocos de cada tipo: así caben los cuatro sin que uno tape a los demás. */
const POR_TIPO = 6;

async function buscarOrigenes(consulta: string): Promise<OrigenNota[]> {
  const q = normalizeAnswer(consulta);
  if (!q) return [];
  const { filter, modoLimpio } = useSettingsStore.getState();
  const contiene = (...textos: string[]) => textos.some((t) => normalizeAnswer(t).includes(q));
  const { gramatica, errores } = loadContent();

  const frases = await searchEntries(consulta, filter(), POR_TIPO);
  const temas = gramatica.temas.filter((t) => contiene(t.titulo)).slice(0, POR_TIPO);
  const deErrores = errores.errores.filter((e) => contiene(e.lo_correcto, e.lo_que_dices)).slice(0, POR_TIPO);
  const lineas = clipsVisibles(todosLosClips(), modoLimpio)
    .flatMap((c) => c.lineas.map((l, i) => ({ clipId: c.id, linea: i + 1, l })))
    .filter(({ l }) => contiene(l.en, l.es))
    .slice(0, POR_TIPO);

  return [
    ...frases.map(origenDeFrase),
    ...temas.map(origenDeTema),
    ...deErrores.map(origenDeError),
    ...lineas.map(({ clipId, linea, l }) => origenDeLinea(clipId, linea, l)),
  ];
}

/** Buscar con qué se vincula una nota: frases, temas, errores y líneas de clip, con los mismos filtros de contenido de la app. */
export function useVincular() {
  const [consulta, setConsulta] = useState('');
  const [resultados, setResultados] = useState<OrigenNota[]>([]);
  const buscando = consulta.trim().length >= MINIMO_LETRAS;

  useEffect(() => {
    if (!buscando) {
      setResultados([]);
      return;
    }
    let vigente = true;
    const reloj = setTimeout(() => {
      buscarOrigenes(consulta).then(
        (r) => {
          if (vigente) setResultados(r);
        },
        () => undefined
      );
    }, ESPERA_MS);
    return () => {
      vigente = false;
      clearTimeout(reloj);
    };
  }, [consulta, buscando]);

  return { consulta, setConsulta, resultados, buscando };
}
