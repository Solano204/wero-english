import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { diaDeNota, sinMarcas } from '@/domain/notas';
import { useNotasTema } from '@/features/gramatica/hooks/useNotasTema';
import { Button, Carga, Fila, ListaFilas } from '@/shared/ui';
import { color, font, space } from '@/theme';
import type { GramaticaTema } from '@/types';

/** «Mis notas» al final del tema: las que ya tiene, la más reciente arriba, y el botón para escribir otra. */
export function MisNotas({ tema }: { tema: GramaticaTema }) {
  const { carga, abrir, nueva } = useNotasTema(tema);

  return (
    <Carga carga={carga}>
      {(notas) => (
        <View style={styles.bloque}>
          {notas.length > 0 ? (
            <ListaFilas>
              {notas.map((n) => (
                <Fila
                  key={n.id}
                  titulo={n.titulo || sinMarcas(n.texto)}
                  detalle={n.titulo && n.texto ? `${diaDeNota(n.editada_en)} · ${sinMarcas(n.texto)}` : diaDeNota(n.editada_en)}
                  onPress={() => abrir(n.id)}
                />
              ))}
            </ListaFilas>
          ) : (
            <Text style={styles.vacio}>Escribe aquí tus ejemplos, dudas o trucos para este tema.</Text>
          )}
          <Button label={notas.length > 0 ? 'Escribir otra nota' : 'Escribir una nota'} icon="note" variant="secondary" onPress={nueva} style={styles.boton} />
        </View>
      )}
    </Carga>
  );
}

const styles = StyleSheet.create({
  bloque: { gap: space.md },
  vacio: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  boton: { alignSelf: 'flex-start' },
});
