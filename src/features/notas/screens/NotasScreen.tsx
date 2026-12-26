import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { TarjetaNota } from '@/features/notas/components/TarjetaNota';
import { useMisNotas } from '@/features/notas/hooks/useMisNotas';
import { Buscador, Button, Carga, EmptyState, FilaChips, Icon, Screen, TituloGrande } from '@/shared/ui';
import { color, font, layout, radius, space } from '@/theme';
import type { Nota } from '@/types/notas';

const claveNota = (n: Nota) => String(n.id);
const Separador = () => <View style={styles.separador} />;

/** Pestaña Notas: las fijadas arriba y luego la que se tocó más tarde, con buscador y filtros por tipo. */
export function NotasScreen() {
  const { abrir, nueva, carga, total, visibles, opciones, filtro, setFiltro, consulta, setConsulta, limpiar } = useMisNotas();

  const encabezado = (
    <View style={styles.encabezado}>
      <TituloGrande titulo="Mis notas" subtitulo="Frases, reglas, ideas: lo que quieras recordar" derecha={<Button label="Nueva" icon="add" accessibilityLabel="Nueva nota" size="sm" onPress={nueva} />} />
      {total > 0 ? (
        <>
          <Buscador valor={consulta} onCambio={setConsulta} pista="Busca en tus notas" />
          <FilaChips opciones={opciones} valor={filtro} onCambio={setFiltro} />
        </>
      ) : null}
      <View style={styles.consejo}>
        <Icon name="hint" color={color.accentDeep} />
        <Text style={styles.consejoTexto}>
          Escribe lo que quieras, o toca el ícono de nota en cualquier frase, clip o regla y se guarda con su origen.
        </Text>
      </View>
    </View>
  );

  const vacio =
    total === 0 ? (
      <EmptyState icon="note" title="Todavía no tienes notas" body="Lo que apuntes aparece aquí, con lo más reciente arriba." actionLabel="Escribir una nota" onAction={nueva} />
    ) : (
      <EmptyState title="Ninguna nota coincide" body="Prueba con otra palabra o con otro filtro." actionLabel="Ver todas" onAction={limpiar} />
    );

  return (
    <Screen edges={['top']} padded={false}>
      <Carga carga={carga} style={styles.lista}>
        {() => (
          <FlatList
            style={styles.lista}
            contentContainerStyle={styles.contenido}
            data={visibles}
            keyExtractor={claveNota}
            renderItem={({ item }) => <TarjetaNota nota={item} onAbrir={abrir} />}
            ItemSeparatorComponent={Separador}
            ListHeaderComponent={encabezado}
            ListEmptyComponent={vacio}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          />
        )}
      </Carga>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lista: { flex: 1 },
  // El margen va en el contenido y no en la pantalla: así la fila de filtros llega hasta el borde.
  contenido: { padding: layout.screenPad },
  encabezado: { gap: space.md, paddingBottom: space.md },
  separador: { height: space.md },
  consejo: { flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: color.accentSoft },
  consejoTexto: { flex: 1, fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.accentDeep },
});
