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

/** Las tres opciones de respuesta de un nodo de Aventura, cada una con su botón para oírla; la respuesta sale pegada a la que elegiste. */
export function OpcionesNodo({ opciones, elegidaIndice, habilitadas, onElegir, bajoElegida }: Props) {
  const op0 = opciones[0];
  const op1 = opciones[1];
  const op2 = opciones[2];

  const estadoDe = (i: number): OptionState => {
    if (elegidaIndice === null) return 'idle';
    return elegidaIndice === i ? 'chosen' : 'dimmed';
  };

  return (
    <View style={styles.caja}>
      {op0 ? (
        <OptionButton
          label={op0.texto}
          audio={op0.audio}
          index={0}
          state={estadoDe(0)}
          disabled={!habilitadas || elegidaIndice !== null}
          onPress={() => onElegir(0, op0)}
        />
      ) : null}
      {op0 && elegidaIndice === 0 ? bajoElegida : null}
      {op1 ? (
        <OptionButton
          label={op1.texto}
          audio={op1.audio}
          index={1}
          state={estadoDe(1)}
          disabled={!habilitadas || elegidaIndice !== null}
          onPress={() => onElegir(1, op1)}
        />
      ) : null}
      {op1 && elegidaIndice === 1 ? bajoElegida : null}
      {op2 ? (
        <OptionButton
          label={op2.texto}
          audio={op2.audio}
          index={2}
          state={estadoDe(2)}
          disabled={!habilitadas || elegidaIndice !== null}
          onPress={() => onElegir(2, op2)}
        />
      ) : null}
      {op2 && elegidaIndice === 2 ? bajoElegida : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: space.md },
});
