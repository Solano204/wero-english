import React from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { OrigenNota, TipoOrigen } from '@/types/notas';
import type { RootStackParams } from '@/types/rutas';
import { IconButton } from './IconButton';

const ETIQUETA: Readonly<Record<TipoOrigen, string>> = {
  frase: 'Guardar una nota de esta frase',
  clip: 'Guardar una nota de esta línea',
  tema: 'Guardar una nota de este tema',
  error: 'Guardar una nota de este error',
};

interface Props {
  origen: OrigenNota;
  /** `note` donde se lee; `bookmark` donde se guarda al paso (una línea de clip, Repite en voz alta, Shadowing). */
  icono?: 'note' | 'bookmark';
  /** `claro` en el encabezado; `tenue` dentro de una tarjeta blanca. */
  tono?: 'claro' | 'tenue';
  tamano?: 'md' | 'lg';
  /** Ya tiene nota: se pinta con el tinte de marca. */
  conNota?: boolean;
  /** Apagado mientras se graba: salir de la pantalla perdería la toma. */
  disabled?: boolean;
}

/** El ícono de nota: abre la hoja «Nota de esta frase» con el origen ya puesto. */
export function BotonNota({ origen, icono = 'note', tono = 'tenue', tamano = 'md', conNota = false, disabled }: Props) {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  return (
    <IconButton
      icono={icono}
      etiqueta={conNota ? `${ETIQUETA[origen.tipo]}. Ya tiene nota` : ETIQUETA[origen.tipo]}
      tono={conNota ? 'suave' : tono}
      tamano={tamano}
      disabled={disabled}
      onPress={() => nav.navigate('NotaRapida', { origen })}
    />
  );
}
