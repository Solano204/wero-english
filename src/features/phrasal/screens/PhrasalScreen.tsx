import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { AnuncioBanner, EmptyState, Header, Screen } from '@/shared/ui';
import { Buscador } from '@/shared/ui/Buscador';
import { RenglonVerbo } from '@/features/phrasal/components/RenglonVerbo';
import { conteo } from '@/domain/texto';
import { color, font, space } from '@/theme';
import { ItemVerbo, usePhrasal } from '@/features/phrasal/hooks/usePhrasal';

const keyDe = (item: ItemVerbo) => item.verbo;

const Separador = () => <View style={styles.separador} />;

/**
 * Phrasal verbs, agrupados por verbo.
 *
 * Lo que hay que aprender aquí no es una palabra sino que el mismo verbo
 * cambia de significado por completo según la partícula. `Give up` no
 * tiene nada que ver con `give in`, y estudiarlos como entradas sueltas
 * es exactamente lo que hace que nunca se peguen.
 *
 * Por eso la pantalla abre con la lista de verbos y no con la de 207
 * frases: el usuario ve las cinco caras de `take` juntas y ahí es donde
 * cae el veinte. Tocar un verbo abre su propia página: ahí las formas
 * se eligen girando la ruleta de partículas.
 *
 * La lista está virtualizada y sus renglones no se reacomodan entre sí:
 * abrir un verbo ya no crece una tarjeta dentro de la lista, que era lo
 * que dejaba a las de abajo encimadas.
 */
export function PhrasalScreen() {
  const { nav, content, consulta, setConsulta, grupos, items, abrir } = usePhrasal();

  const renderItem = ({ item }: { item: ItemVerbo }) => (
    <RenglonVerbo verbo={item.verbo} formas={item.formas} coinciden={item.coinciden} onAbrir={abrir} />
  );

  const intro = (
    <Text style={styles.intro}>
      El verbo no cambia; la partícula sí, y con ella todo el significado. Toca uno para ver ejemplos.
    </Text>
  );
  const vacio = consulta.trim() ? (
    <EmptyState
      title={`Ningún verbo coincide con «${consulta.trim()}»`}
      body="Prueba con el verbo, la partícula o una palabra del significado."
      actionLabel="Borrar búsqueda"
      onAction={() => setConsulta('')}
    />
  ) : (
    <EmptyState
      title="Todavía no hay phrasal verbs cargados"
      body="Instala el catálogo de verbos para empezar a estudiar."
      actionLabel="Ir a Descargas"
      onAction={() => nav.navigate('Downloads')}
    />
  );

  return (
    <Screen style={styles.pantalla} banner={<AnuncioBanner />}>
      <Header onBack={() => nav.goBack()} title="Phrasal verbs" subtitle={`${conteo(content.phrasal.total, 'frase')} en ${conteo(grupos.length, 'verbo')}`} />
      <Buscador valor={consulta} onCambio={setConsulta} pista="Busca un verbo o una partícula" />
      <FlatList
        style={styles.lista}
        contentContainerStyle={styles.contenido}
        data={items}
        keyExtractor={keyDe}
        renderItem={renderItem}
        ItemSeparatorComponent={Separador}
        ListHeaderComponent={intro}
        ListEmptyComponent={vacio}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        windowSize={7}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pantalla: { paddingBottom: 0 },
  // La lista llega hasta el borde de abajo: su propio relleno reserva el hueco.
  lista: { flex: 1 },
  contenido: { paddingTop: space.sm, paddingBottom: space.xxxl },
  intro: {
    fontFamily: font.family.body,
    fontSize: font.size.nota,
    lineHeight: font.size.nota * 1.45,
    color: color.textMuted,
    marginBottom: space.md,
  },
  separador: { height: space.sm },
});
