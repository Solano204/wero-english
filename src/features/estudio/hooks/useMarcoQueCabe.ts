import { useRef, useState } from 'react';
import { altoImagenQueCabe } from '@/domain/marcoEstudio';

type Medida = 'tarjeta' | 'instruccion' | 'frase' | 'opciones';

/**
 * The height of a study card's image frame once the card has measured itself. The frame shrinks on a long card so the
 * four options fit; the phrase block is stored without the image, so shrinking the image does not change what was
 * measured. `cede` is false for cards that are not answered with options: they keep the base height.
 */
export function useMarcoQueCabe(altoBase: number, huecos: number, cede: boolean) {
  const [medido, setMedido] = useState({ tarjeta: 0, instruccion: 0, frase: 0, opciones: 0 });
  const todoMedido = medido.tarjeta > 0 && medido.instruccion > 0 && medido.frase > 0 && medido.opciones > 0;
  const alto = cede ? altoImagenQueCabe(altoBase, todoMedido ? { ...medido, huecos } : null) : altoBase;
  const dibujado = useRef(alto);
  dibujado.current = alto;

  const anotar = (campo: Medida, valor: number) => {
    const v = Math.round(campo === 'frase' ? valor - dibujado.current : valor);
    setMedido((m) => (Math.abs(m[campo] - v) < 1 ? m : { ...m, [campo]: v }));
  };
  return { alto, anotar };
}
