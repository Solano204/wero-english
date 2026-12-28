import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { OptionButton, type OptionState } from '@/shared/ui';
import { space } from '@/theme';
import type { EscenarioOpcion } from '@/types/aventura';

interface Props {
  opciones: EscenarioOpcion[];
  elegidaIndice: number | null;
  habilitadas: boolean;
  onElegir: (indice: number, opcion: EscenarioOpcion) => void;
  /** Lo que va justo debajo de la opción elegida (la respuesta del personaje con su audio). */
  bajoElegida?: ReactNode;
}

/**
 * Las tres opciones de respuesta de un nodo de Aventura, cada una con su botón para oírla. Al elegir, las otras dos
 * se van: queda la escogida y, pegada a ella, la respuesta del personaje.
 */
export function OpcionesNodo({ opciones, elegidaIndice, habilitadas, onElegir, bajoElegida }: Props) {
  const estadoDe = (i: number): OptionState => (elegidaIndice === i ? 'chosen' : 'idle');
  const visibles = opciones.slice(0, 3).map((opcion, indice) => ({ opcion, indice }));
  const aLaVista = elegidaIndice === null ? visibles : visibles.filter((v) => v.indice === elegidaIndice);

  return (
    <View style={styles.caja}>
      {aLaVista.map(({ opcion, indice }) => (
        <OptionButton
          key={indice}
          label={opcion.texto}
          traduccion={opcion.texto_es}
          audio={opcion.audio}
          index={indice}
          state={estadoDe(indice)}
          disabled={!habilitadas || elegidaIndice !== null}
          onPress={() => onElegir(indice, opcion)}
        />
      ))}
      {elegidaIndice !== null && aLaVista.length > 0 ? bajoElegida : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: space.md },
});
