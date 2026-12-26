import React from 'react';
import { FlatList, StyleSheet, View, type ListRenderItemInfo } from 'react-native';
import { Badge, Button, Carga, EmptyState, Header, Screen } from '@/shared/ui';
import { ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { EntryRow } from '@/features/vocabulario/components/EntryRow';
import { EntryRowHueso } from '@/features/vocabulario/components/EntryRowHueso';
import { conteo, miles, plural } from '@/domain/texto';
import { color, layout, radius, space } from '@/theme';
import type { Entry } from '@/types';
import { useDetallePack } from '@/features/vocabulario/hooks/useDetallePack';

/**
 * Las frases de un pack.
 *
 * Con FlatList y no con map dentro de un ScrollView: un pack llega a cientos de
 * renglones y renderizarlos todos de golpe se siente al abrir.
 */
export function PackDetailScreen() {
  const { nav, params, carga, pack, abrir } = useDetallePack();

  return (
    <Screen
      padded={false}
      footer={<Button label="Estudiar este pack" size="lg" onPress={() => nav.navigate('Study', { packId: params.packId })} full />}
    >
      <View style={styles.cabeza}>
        <Header
          onBack={() => nav.goBack()}
          title={pack?.nombre ?? 'Pack'}
          subtitle={carga.datos ? conteo(carga.datos.frases.length, 'frase') : undefined}
        />
      </View>

      <Carga
        carga={carga}
        style={styles.cuerpo}
        esqueleto={
          <ProveedorEsqueleto etiqueta="Cargando las frases" style={styles.lista}>
            {Array.from({ length: 6 }, (_, i) => (
              <EntryRowHueso key={i} />
            ))}
          </ProveedorEsqueleto>
        }
      >
        {({ frases, vistas, dominadas, porRepasar }) => (
          <>
            {vistas > 0 ? (
              <View style={styles.chips}>
                <Badge label={`${miles(vistas)} ${plural(vistas, 'vista', 'vistas')}`} />
                {dominadas.size > 0 ? (
                  <Badge label={`${miles(dominadas.size)} ${plural(dominadas.size, 'dominada', 'dominadas')}`} tone="good" />
                ) : null}
                {porRepasar.size > 0 ? <Badge label={`${miles(porRepasar.size)} por repasar`} tone="warn" /> : null}
              </View>
            ) : null}
            <FlatList
              data={frases}
              keyExtractor={claveEntrada}
              renderItem={({ item, index }: ListRenderItemInfo<Entry>) => (
                <EntryRow
                  entry={item}
                  index={index}
                  onPress={abrir}
                  dominada={dominadas.has(item.id)}
                  porRepasar={porRepasar.has(item.id)}
                />
              )}
              style={styles.scroll}
              contentContainerStyle={frases.length > 0 ? styles.lista : undefined}
              ItemSeparatorComponent={Separador}
              ListEmptyComponent={
                <EmptyState
                  icon="book"
                  title="Sin frases disponibles"
                  body="No hay frases en este pack con los filtros actuales."
                />
              }
              initialNumToRender={12}
              maxToRenderPerBatch={10}
              windowSize={7}
              removeClippedSubviews
            />
          </>
        )}
      </Carga>
    </Screen>
  );
}

const claveEntrada = (e: Entry) => String(e.id);

function Separador() {
  return <View style={styles.linea} />;
}

const styles = StyleSheet.create({
  cabeza: { paddingHorizontal: layout.screenPad, paddingTop: layout.screenPad },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingBottom: space.md },
  // El margen va por fuera de la lista y no en su contenido: arrastrar desde esa orilla dejaba los renglones sin responder.
  cuerpo: { flex: 1, marginHorizontal: layout.screenPad },
  scroll: { flex: 1 },
  lista: {
    marginBottom: space.lg,
    paddingVertical: space.xs,
    borderRadius: radius.lg,
    backgroundColor: color.cardVidrio,
  },
  linea: { height: 1, marginHorizontal: space.lg, backgroundColor: color.surfaceAlt },
});
