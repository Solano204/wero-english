import React, { memo, useCallback } from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Card, Carga, EmptyState, Header, Icon, ProgressBar, Screen, type IconName } from '@/shared/ui';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { getStats } from '@/data/repos/estadisticas';
import { resumenTodos } from '@/data/repos/niveles';
import { getGameRecords } from '@/data/repos/partidas';
import { useAuthStore } from '@/estado/useAuthStore';
import { useCarga } from '@/shared/hooks/useCarga';
import type { Niveles } from '@/domain/resumenNiveles';
import type { JuegoRecord, Stats } from '@/types';
import { color, font, layout, radius, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

interface Logro {
  id: string;
  titulo: string;
  icono: IconName;
  actual: number;
  meta: number;
}

function calcularLogros(stats: Stats | null, niveles: Record<string, Niveles>, records: Record<string, JuegoRecord>): Logro[] {
  const vistas = stats?.vistas ?? 0;
  const dominadas = stats?.dominadas ?? 0;
  const racha = stats?.rachaMax ?? 0;
  const favoritas = stats?.favoritas ?? 0;
  const nivelesJugados = Object.values(niveles).reduce((s, n) => s + n.jugados, 0);
  const estrellas = Object.values(niveles).reduce((s, n) => s + n.estrellas, 0);
  const partidasCazala = records.cazala?.partidas ?? 0;

  return [
    { id: 'inicio', titulo: 'Inicio', icono: 'target', actual: vistas, meta: 1 },
    { id: 'racha', titulo: 'Racha', icono: 'fire', actual: racha, meta: 3 },
    { id: 'palabras', titulo: 'Palabras', icono: 'book', actual: vistas, meta: 25 },
    { id: 'charla', titulo: 'Charla', icono: 'microphone', actual: partidasCazala, meta: 1 },
    { id: 'ritmo', titulo: 'Ritmo', icono: 'progress', actual: racha, meta: 7 },
    { id: 'diario', titulo: 'Diario', icono: 'hexagon', actual: nivelesJugados, meta: 5 },
    { id: 'foco', titulo: 'Foco', icono: 'star-filled', actual: favoritas, meta: 5 },
    { id: 'viajero', titulo: 'Viajero', icono: 'explore', actual: vistas, meta: 100 },
    { id: 'lectura', titulo: 'Lectura', icono: 'books', actual: dominadas, meta: 10 },
    { id: 'saber', titulo: 'Saber', icono: 'hint', actual: estrellas, meta: 15 },
    { id: 'nativo', titulo: 'Nativo', icono: 'waveform', actual: dominadas, meta: 50 },
    { id: 'experto', titulo: 'Experto', icono: 'star', actual: dominadas, meta: 150 },
  ];
}

/**
 * Logros del usuario (mockup 48), calculados a partir de su progreso real en SQLite.
 */
const FichaLogro = memo(function FichaLogro({ item }: { item: Logro }) {
  const abierto = item.actual >= item.meta;
  return (
    <Card
      compacta
      style={abierto ? styles.ficha : styles.fichaBloqueada}
      accessibilityLabel={`${item.titulo}: ${Math.min(item.actual, item.meta)} de ${item.meta}`}
    >
      <Icon
        name={abierto ? item.icono : 'lock'}
        size="lg"
        color={abierto ? color.accent : color.textFaint}
      />
      <Text style={[styles.fichaTitulo, !abierto && styles.fichaTituloOff]}>
        {item.titulo}
      </Text>
      {!abierto ? (
        <View style={styles.metaBloque}>
          <Text style={styles.metaTexto}>
            {item.actual}/{item.meta}
          </Text>
          <ProgressBar value={item.actual} total={item.meta} height={4} />
        </View>
      ) : null}
    </Card>
  );
});

export function LogrosScreen() {
  const nav = useNavigation<Nav>();
  const user = useAuthStore((s) => s.user);

  const renderLogro: ListRenderItem<Logro> = useCallback(
    ({ item }) => <FichaLogro item={item} />,
    []
  );

  const carga = useCarga(
    async () => {
      if (!user) return { stats: null, niveles: {}, records: {} };
      const [stats, niveles, records] = await Promise.all([
        getStats(user.id),
        resumenTodos(user.id),
        getGameRecords(user.id),
      ]);
      return { stats, niveles, records };
    },
    [user],
    { alEnfocar: true }
  );

  return (
    <Screen padded={false} style={styles.pantalla}>
      <View style={styles.cabecera}>
        <Header onBack={() => nav.goBack()} title="Mis logros" />
      </View>

      <Carga
        carga={carga}
        style={styles.flex}
        esqueleto={
          <ProveedorEsqueleto etiqueta="Cargando logros" style={styles.esqueleto}>
            {['a', 'b', 'c', 'd', 'e', 'f'].map((k) => (
              <Hueso key={k} height={100} width="30%" radius={radius.lg} />
            ))}
          </ProveedorEsqueleto>
        }
        vacio={<EmptyState icon="star" title="Sin logros todavía" />}
      >
        {({ stats, niveles, records }) => {
          const lista = calcularLogros(stats, niveles, records);
          const logrados = lista.filter((l) => l.actual >= l.meta).length;
          return (
            <FlatList
              data={lista}
              numColumns={3}
              keyExtractor={(item) => item.id}
              renderItem={renderLogro}
              ListHeaderComponent={
                <Text style={styles.conteo}>
                  {logrados} de {lista.length}
                </Text>
              }
              columnWrapperStyle={styles.fila}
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
  esqueleto: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: layout.screenPad },
  lista: { paddingHorizontal: layout.screenPad, paddingBottom: space.xxxl, gap: space.sm },
  fila: { gap: space.sm },
  conteo: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted, marginBottom: space.xs },
  ficha: { flex: 1, minHeight: 108, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  fichaBloqueada: { flex: 1, minHeight: 108, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  fichaTitulo: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text, textAlign: 'center' },
  fichaTituloOff: { color: color.textMuted },
  metaBloque: { alignSelf: 'stretch', gap: space.xs },
  metaTexto: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted, textAlign: 'center' },
});
