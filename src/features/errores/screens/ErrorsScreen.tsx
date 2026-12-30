import React from 'react';
import { FlatList, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { AnuncioBanner, EmptyState, FilaChips, Header, Presionable, Screen } from '@/shared/ui';
import { ConteoEncabezado } from '@/shared/ui/ConteoEncabezado';
import { Marcador } from '@/shared/ui/fx/Marcador';
import { TarjetaError } from '@/features/errores/components/TarjetaError';
import { CATEGORIAS_ERRORES, ORDENES_ERRORES } from '@/domain/errores';
import { color, font, layout, space } from '@/theme';
import type { ErrorCard } from '@/types';
import { useErrores } from '@/features/errores/hooks/useErrores';

/** Cuántas tarjetas entran animadas al cambiar de filtro; el resto aparece directo. */
const ANIMADAS = 8;

/**
 * P-22, los errores que te delatan.
 *
 * Bajo el título, el número de errores rueda con el `Marcador` («193 errores» sin filtro, «32 de 193» con filtro). Los
 * chips de categoría llevan su cuenta; debajo, el orden de ahora y «Cambiar orden» (más graves primero, o en orden), que
 * solo reordena y se guarda en ajustes. Al cambiar de filtro u orden la lista sale en `rapido` y las primeras
 * ocho tarjetas entran escalonadas; con «reducir movimiento» cambia sin animar.
 */
export function ErrorsScreen() {
  const { nav, todos, cat, orden, vista, salida, cuentas, lista, encabezado, elegirCategoria, elegirOrden, abrir } = useErrores();

  const renderItem = ({ item, index }: ListRenderItemInfo<ErrorCard>) => (
    <TarjetaError error={item} indice={index} animar={index < ANIMADAS} onAbrir={abrir} />
  );

  const categorias = CATEGORIAS_ERRORES.map((c) => ({ id: c.id, label: `${c.label} ${cuentas[c.id]}` }));
  const actual = ORDENES_ERRORES.find((o) => o.id === orden);
  const otro = ORDENES_ERRORES.find((o) => o.id !== orden);

  const estiloSalida = useAnimatedStyle(() => ({ opacity: salida.get() }));

  if (todos.length === 0) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Errores" />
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

  return (
    <Screen padded={false} style={styles.pantalla} banner={<AnuncioBanner />}>
      <View style={styles.tope}>
        <Header
          onBack={() => nav.goBack()}
          title="Errores que te delatan"
          subtitle={
            <ConteoEncabezado resto={encabezado.resto} anuncio={encabezado.anuncio}>
              <Marcador valor={encabezado.numero} tamano={font.size.xs} color={color.textMuted} />
            </ConteoEncabezado>
          }
        />
        <FilaChips opciones={categorias} valor={cat} onCambio={elegirCategoria} />
        <View style={styles.ordenar}>
          <Text style={styles.orden}>{actual?.label}</Text>
          {otro ? (
            <Presionable
              onPress={() => elegirOrden(otro.id)}
              accessibilityRole="button"
              accessibilityLabel={`Cambiar orden a «${otro.label}»`}
              style={styles.cambiar}
            >
              <Text style={styles.cambiarTexto}>Cambiar orden</Text>
            </Presionable>
          ) : null}
        </View>
      </View>

      <Animated.View style={[styles.flex, estiloSalida]}>
        <FlatList
          key={`${vista.cat}|${vista.orden}`}
          data={lista}
          keyExtractor={claveError}
          renderItem={renderItem}
          ItemSeparatorComponent={Separador}
          contentContainerStyle={styles.list}
          initialNumToRender={ANIMADAS}
          windowSize={7}
          removeClippedSubviews
        />
      </Animated.View>
    </Screen>
  );
}

const claveError = (e: ErrorCard) => e.id;

function Separador() {
  return <View style={styles.sep} />;
}

const styles = StyleSheet.create({
  // La lista llega hasta abajo: el respiro va en su contenido.
  pantalla: { paddingBottom: 0 },
  flex: { flex: 1 },
  tope: { paddingHorizontal: layout.screenPad, paddingTop: layout.screenPad },
  ordenar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  orden: { flexShrink: 1, fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  cambiar: { minHeight: layout.tapMin, justifyContent: 'center' },
  cambiarTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.accent },
  list: { paddingHorizontal: layout.screenPad, paddingBottom: space.xxxl },
  sep: { height: space.md },
});
