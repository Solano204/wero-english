import React, { useCallback } from 'react';
import { FlatList, StyleSheet, View, type ListRenderItem } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Carga, EmptyState, Header, Screen } from '@/shared/ui';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { aventuraEnCurso } from '@/domain/seguir';
import { EscenarioEnCurso, TarjetaEscenario } from '@/features/aventura/components/TarjetaEscenario';
import { getEscenarios } from '@/data/escenarios';
import { getAvancesAventura } from '@/data/repos/aventura';
import { useAuthStore } from '@/estado/useAuthStore';
import { useCarga } from '@/shared/hooks/useCarga';
import { layout, radius, space } from '@/theme';
import type { AvanceEscenario, EscenarioHistoria } from '@/types/aventura';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

interface ItemMapa {
  indice: number;
  escenario: EscenarioHistoria;
  avance: AvanceEscenario | null;
}

/**
 * Mapa de los 15 escenarios de Aventura (mockup 46).
 *
 * Muestra cada historia con su avance real guardado en SQLite:
 * sin empezar, en curso o terminado con su desenlace.
 */
export function AventuraMapaScreen() {
  const nav = useNavigation<Nav>();
  const user = useAuthStore((s) => s.user);

  const carga = useCarga(
    async (): Promise<ItemMapa[]> => {
      const lista = getEscenarios();
      const avances = user ? await getAvancesAventura(user.id) : new Map<string, AvanceEscenario>();
      return lista.map((escenario, indice) => ({
        indice,
        escenario,
        avance: avances.get(escenario.id) ?? null,
      }));
    },
    [user?.id],
    { alEnfocar: true }
  );

  const abrirEscenario = useCallback(
    (escenarioId: string) => {
      nav.navigate('Aventura', { escenarioId });
    },
    [nav]
  );

  const renderItem: ListRenderItem<ItemMapa> = useCallback(
    ({ item }) => (
      <TarjetaEscenario
        indice={item.indice}
        escenario={item.escenario}
        avance={item.avance}
        onPress={() => abrirEscenario(item.escenario.id)}
      />
    ),
    [abrirEscenario]
  );

  return (
    <Screen padded={false} style={styles.pantalla}>
      <View style={styles.cabecera}>
        <Header onBack={() => nav.goBack()} title="Aventura" subtitle="15 historias interactivas" />
      </View>

      <Carga
        carga={carga}
        style={styles.flex}
        esqueleto={
          <ProveedorEsqueleto etiqueta="Cargando escenarios" style={styles.esqueleto}>
            {['e1', 'e2', 'e3', 'e4', 'e5'].map((k) => (
              <Hueso key={k} height={96} radius={radius.lg} />
            ))}
          </ProveedorEsqueleto>
        }
        vacio={
          <EmptyState
            icon="explore"
            title="Todavía no hay escenarios"
            body="Faltan los archivos JSON de escenarios en assets/data/escenarios."
          />
        }
      >
        {(items) => {
          const enCurso = aventuraEnCurso(items.flatMap((i) => (i.avance ? [i.avance] : [])));
          const actual = enCurso ? items.find((i) => i.escenario.id === enCurso.escenarioId) : undefined;
          return (
          <FlatList
            data={items.filter((i) => i !== actual)}
            ListHeaderComponent={
              actual && enCurso ? (
                <View>
                  <EscenarioEnCurso escenario={actual.escenario} avance={enCurso} onPress={() => abrirEscenario(actual.escenario.id)} />
                  <SectionTitle title="Más historias" variante="etiqueta" />
                </View>
              ) : null
            }
            keyExtractor={(item) => item.escenario.id}
            renderItem={renderItem}
            contentContainerStyle={styles.lista}
            showsVerticalScrollIndicator={false}
          />
          );
        }}
      </Carga>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // La lista llega hasta abajo: el respiro va en su contenido.
  pantalla: { paddingBottom: 0 },
  flex: { flex: 1 },
  cabecera: { paddingTop: layout.screenPad, paddingHorizontal: layout.screenPad },
  esqueleto: { paddingHorizontal: layout.screenPad, gap: space.md },
  lista: { paddingHorizontal: layout.screenPad, paddingBottom: space.xxxl, gap: space.md },
});
