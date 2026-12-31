import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, ErrorCarga, FilaChips, Header, Screen } from '@/shared/ui';
import { ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { HuesoReduccion, TarjetaReduccion } from '@/features/sonidos/components/TarjetaReduccion';
import { color, font, space } from '@/theme';
import { useContracciones } from '@/features/sonidos/hooks/useContracciones';
import type { Entry } from '@/types';

/** Las tarjetas que caben en una pantalla: los huesos de la carga y el primer lote de la lista. */
const HUESOS = 4;

const keyDe = (e: Entry) => String(e.id);
const renderItem = ({ item }: { item: Entry }) => <TarjetaReduccion entry={item} />;
const Separador = () => <View style={styles.separador} />;

/** P-19, «Cómo suena de verdad»: las 75 reducciones del catálogo, por grupo. El ejercicio (Cázala) es otra pantalla.
 * Lista virtualizada: el grupo mayor trae 30 tarjetas y 150 botones, y montarlos juntos congelaba la app. */
export function ContractionsScreen() {
  const { nav, content, grupos, activo, setActivo, carga, entries, cargando } = useContracciones();

  if (grupos.length === 0) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Cómo suena de verdad" />
        <EmptyState
          icon="warning"
          title="Falta el contenido"
          body="Esta sección requiere la descarga del paquete de contenido."
          actionLabel="Descargar ahora"
          onAction={() => nav.navigate('Downloads')}
        />
      </Screen>
    );
  }

  const grupo = grupos.find((g) => g.id === activo);

  const descripcion = grupo ? <Text style={styles.desc}>{grupo.descripcion}</Text> : null;

  return (
    <Screen style={styles.pantalla}>
      <Header
        onBack={() => nav.goBack()}
        title="Cómo suena de verdad"
        subtitle={`${content.contracciones.total_reducciones} reducciones`}
      />

      <FilaChips opciones={grupos.map((g) => ({ id: g.id, label: g.nombre }))} valor={activo} onCambio={setActivo} />

      {carga.estado === 'error' ? (
        <>
          {descripcion}
          <ErrorCarga onReintentar={carga.reintentar} />
        </>
      ) : cargando ? (
        <>
          {descripcion}
          {carga.demora ? (
            <ProveedorEsqueleto etiqueta="Cargando las reducciones" style={styles.huesos}>
              {Array.from({ length: HUESOS }, (_, i) => (
                <HuesoReduccion key={i} />
              ))}
            </ProveedorEsqueleto>
          ) : null}
        </>
      ) : (
        // La llave regresa la lista al principio al cambiar de grupo. Sin fundido de entrada: arrancaba en opacidad 0 y,
        // si no corría, la lista cargada no se veía.
        <FlatList
          key={activo}
          style={styles.lista}
          contentContainerStyle={styles.contenido}
          data={entries}
          keyExtractor={keyDe}
          renderItem={renderItem}
          ItemSeparatorComponent={Separador}
          ListHeaderComponent={descripcion}
          ListHeaderComponentStyle={styles.encabezado}
          ListFooterComponent={
            <Button label="Probar con Cázala" onPress={() => nav.navigate('Cazala')} style={styles.cta} full />
          }
          showsVerticalScrollIndicator={false}
          initialNumToRender={HUESOS}
          maxToRenderPerBatch={HUESOS}
          windowSize={5}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  desc: {
    fontFamily: font.family.body,
    fontSize: font.size.fila,
    lineHeight: font.size.fila * 1.4,
    color: color.textMuted,
    marginTop: space.sm,
  },
  // La lista llega hasta el borde de abajo: su propio relleno reserva el hueco.
  pantalla: { paddingBottom: 0 },
  huesos: { gap: space.md, marginTop: space.md },
  lista: { flex: 1 },
  contenido: { paddingBottom: space.xxxl },
  encabezado: { marginBottom: space.md },
  separador: { height: space.md },
  cta: { marginTop: space.xl },
});
