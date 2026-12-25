import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ListaFilas, Presionable } from '@/shared/ui';
import type { FilaMundoDatos } from '@/features/progreso/logic/datos';
import { color, font, layout } from '@/theme';
import { FilaMundo } from './FilaMundo';

/** Cuántos mundos se ven sin pedir los demás. */
const A_LA_VISTA = 3;

interface Props {
  filas: FilaMundoDatos[];
  activo: boolean;
  onAbrir: (mundoId: string) => void;
}

/** «Por mundo»: los tres que más dominas y un botón que muestra todos. */
export function MundosProgreso({ filas, activo, onAbrir }: Props) {
  const [todos, setTodos] = useState(false);
  const visibles = todos ? filas : filas.slice(0, A_LA_VISTA);
  return (
    <ListaFilas>
      {visibles.map((m, i) => (
        <FilaMundo
          key={m.id}
          mundo={m.id}
          nombre={m.nombre}
          dominadas={m.dominadas}
          total={m.total}
          fraccion={m.fraccion}
          indice={i}
          activo={activo}
          onPress={() => onAbrir(m.id)}
        />
      ))}
      {filas.length > A_LA_VISTA ? (
        <Presionable
          onPress={() => setTodos((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: todos }}
          style={styles.boton}
        >
          <View>
            <Text style={styles.texto}>{todos ? 'Ver menos' : `Ver los ${filas.length} mundos`}</Text>
          </View>
        </Presionable>
      ) : null}
    </ListaFilas>
  );
}

const styles = StyleSheet.create({
  boton: { minHeight: layout.tapMin, alignItems: 'center', justifyContent: 'center' },
  texto: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.accent },
});
