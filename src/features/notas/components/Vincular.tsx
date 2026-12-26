import React, { useEffect } from 'react';
import { BackHandler, FlatList, StyleSheet, Text, View } from 'react-native';
import { nombreDeOrigen } from '@/domain/notas';
import { CabezaNota } from '@/features/notas/components/CabezaNota';
import { ICONO_ORIGEN } from '@/features/notas/components/iconoOrigen';
import { useVincular } from '@/features/notas/hooks/useVincular';
import { Buscador, Fila, ListaFilas, Screen } from '@/shared/ui';
import { color, font, space } from '@/theme';
import type { OrigenNota } from '@/types/notas';

interface Props {
  onElegir: (origen: OrigenNota) => void;
  onCerrar: () => void;
}

const claveOrigen = (o: OrigenNota) => `${o.tipo}-${o.id}-${o.linea ?? 0}`;
const Separador = () => <View style={styles.separador} />;

/** Buscar la frase, el tema, el error o la línea de clip con que se vincula la nota. Atrás regresa al texto. */
export function Vincular({ onElegir, onCerrar }: Props) {
  const { consulta, setConsulta, resultados, buscando } = useVincular();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onCerrar();
      return true;
    });
    return () => sub.remove();
  }, [onCerrar]);

  return (
    <Screen style={styles.pantalla}>
      <CabezaNota titulo="Vincular con" onCancelar={onCerrar} />
      <Buscador valor={consulta} onCambio={setConsulta} pista="Busca una frase, un tema, un error o un clip" />
      <FlatList
        style={styles.lista}
        contentContainerStyle={styles.contenido}
        data={resultados}
        keyExtractor={claveOrigen}
        ItemSeparatorComponent={Separador}
        renderItem={({ item }) => (
          <ListaFilas>
            <Fila
              {...ICONO_ORIGEN[item.tipo]}
              titulo={item.en}
              detalle={item.es ? `${nombreDeOrigen(item)} · ${item.es}` : nombreDeOrigen(item)}
              onPress={() => onElegir(item)}
              derecha={null}
            />
          </ListaFilas>
        )}
        ListEmptyComponent={
          <Text style={styles.vacio}>{buscando ? 'Nada coincide con lo que buscas.' : 'Escribe al menos dos letras, en inglés o en español.'}</Text>
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pantalla: { paddingBottom: 0 },
  lista: { flex: 1 },
  contenido: { paddingVertical: space.md },
  separador: { height: space.sm },
  vacio: { fontFamily: font.family.body, fontSize: font.size.fila, lineHeight: font.size.fila * 1.4, color: color.textMuted, textAlign: 'center', padding: space.xl },
});
