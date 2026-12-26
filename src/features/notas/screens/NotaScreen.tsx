import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CuerpoNota } from '@/features/notas/components/CuerpoNota';
import { VieneDe } from '@/features/notas/components/VieneDe';
import { useNota } from '@/features/notas/hooks/useNota';
import { Carga, Confirmacion, EmptyState, Fila, Header, IconButton, ListaFilas, Screen } from '@/shared/ui';
import { space } from '@/theme';

/** Una nota: lo que dice, de dónde viene y qué se puede hacer con ella. */
export function NotaScreen() {
  const { nav, id, carga, datos, alternarFijada, alternarMazo, borrar, abrirOrigen, aviso, cerrarAviso, preguntarBorrar } = useNota();

  return (
    <View style={styles.raiz}>
      <Screen scroll>
        <Header
          onBack={() => nav.goBack()}
          right={
            datos ? (
              <View style={styles.acciones}>
                <IconButton icono="edit" etiqueta="Editar la nota" onPress={() => nav.navigate('NotaEditar', { id })} />
                <IconButton icono="trash" etiqueta="Borrar la nota" tono="peligro" onPress={preguntarBorrar} />
              </View>
            ) : null
          }
        />
        <Carga carga={carga} vacio={<EmptyState icon="note" title="Esta nota ya no está." />}>
          {(d) =>
            d ? (
              <View style={styles.cuerpo}>
                <CuerpoNota nota={d.nota} />
                {d.nota.origen ? <VieneDe origen={d.nota.origen} audio={d.audio} onVer={d.abrible ? abrirOrigen : null} /> : null}
                <ListaFilas>
                  {d.entry ? (
                    <Fila
                      icono={d.enMazo ? 'star-filled' : 'star'}
                      tinte="sol"
                      titulo={d.enMazo ? 'La frase está en Mi mazo' : 'Agregar la frase a Mi mazo'}
                      detalle={d.enMazo ? 'Toca para quitarla' : 'Para tenerla junto a tus frases guardadas'}
                      prendido={d.enMazo}
                      onPress={alternarMazo}
                    />
                  ) : null}
                  <Fila
                    icono="bookmark"
                    titulo={d.nota.fijada ? 'Fijada arriba' : 'Fijar arriba'}
                    detalle={d.nota.fijada ? 'Toca para soltarla' : 'Sale primero en Mis notas'}
                    prendido={d.nota.fijada}
                    onPress={alternarFijada}
                  />
                </ListaFilas>
              </View>
            ) : null
          }
        </Carga>
      </Screen>
      <Confirmacion
        visible={aviso === 'borrar'}
        icono="trash"
        tinte="error"
        titulo="¿Borrar esta nota?"
        texto="No se puede recuperar después."
        principal={{ label: 'Borrar la nota', onPress: borrar, peligro: true }}
        secundaria={{ label: 'Cancelar', onPress: cerrarAviso }}
        onCerrar={cerrarAviso}
      />
      <Confirmacion
        visible={aviso === 'fallo'}
        icono="warning"
        tinte="aviso"
        titulo="No se pudo guardar el cambio"
        texto="Tu nota sigue como estaba. Intenta otra vez."
        principal={{ label: 'Entendido', onPress: cerrarAviso }}
        onCerrar={cerrarAviso}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  acciones: { flexDirection: 'row', gap: space.sm },
  cuerpo: { gap: space.md },
});
