import React from 'react';
import { StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button, Carga, EmptyState, Header, Screen } from '@/shared/ui';
import { HuesoTarjeta, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { ConteoEncabezado } from '@/shared/ui/ConteoEncabezado';
import { Marcador } from '@/shared/ui/fx/Marcador';
import { AvisoDeshacer } from '@/features/mazo/components/AvisoDeshacer';
import { TarjetaGuardada } from '@/features/mazo/components/TarjetaGuardada';
import { color, font, layout, reacomodarResorte, space } from '@/theme';
import { conteo, plural } from '@/domain/texto';
import type { Entry } from '@/types';
import { useMazo } from '@/features/mazo/hooks/useMazo';

/** Cuántas tarjetas entran animadas al abrir la pantalla; el resto aparece directo. */
const ANIMADAS = 8;

/**
 * Filas que la lista arma por tanda al hacer scroll (el default es 10). Cada tarjeta lleva karaoke por palabra y su
 * grupo de audio: diez de golpe ocupan el hilo de JS más de un cuadro; de cuatro en cuatro la tanda cabe.
 */
const LOTE = 4;

const REACOMODO = reacomodarResorte();

/**
 * P-17, mi mazo: las guardadas con estrella, cada una como una tarjeta con su karaoke y su grupo Inglés · Español. Bajo el
 * título, cuántas hay con el `Marcador`, que baja al quitar. El orden es el de siempre (lo último que repasaste primero): no se
 * guarda la fecha en que se guardó una frase. «Repasar mi mazo» abre una sesión de Estudio solo con estas frases.
 *
 * Quitar: deslizar la tarjeta, mantenerla presionada o la acción del lector de pantalla. La tarjeta se va, las de abajo
 * suben con resorte y un aviso («Quitada de tu mazo · Deshacer») dura 5 s; «Deshacer» la regresa a su lugar. Hay un solo
 * pendiente: quitar otra confirma la anterior. La base se actualiza al quitar, no al vencer el aviso.
 */
export function DeckScreen() {
  const { nav, reducido, carga, items, aviso, reinsertada, nombreMundo, quitar, deshacer, abrir, repasar } = useMazo();

  const renderItem = ({ item, index }: ListRenderItemInfo<Entry>) => (
    <TarjetaGuardada
      entry={item}
      indice={item.id === reinsertada ? 0 : index}
      animar={index < ANIMADAS || item.id === reinsertada}
      mundo={nombreMundo.get(item.mundo)}
      onAbrir={abrir}
      onQuitar={quitar}
    />
  );

  const vacio = (
    <EmptyState
      icon="star"
      title="Tu mazo está vacío"
      body="Aquí se juntan las frases que quieres tener a la mano. Abre una frase, toca Guardar y aparecerá aquí."
      actionLabel="Ir a Frases sueltas"
      onAction={() => nav.navigate('Azar')}
    />
  );

  if (carga.estado !== 'listo') {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Mi mazo" />
        <Carga
          carga={carga}
          vacio={vacio}
          esqueleto={
            <ProveedorEsqueleto etiqueta="Cargando tu mazo" style={styles.list}>
              {Array.from({ length: 6 }, (_, i) => (
                <HuesoTarjeta key={i} lineas={1} />
              ))}
            </ProveedorEsqueleto>
          }
        >
          {() => null}
        </Carga>
      </Screen>
    );
  }

  return (
    <Screen padded={false} style={styles.pantalla}>
      <View style={styles.head}>
        <Header
          onBack={() => nav.goBack()}
          title="Mi mazo"
          subtitle={
            <ConteoEncabezado resto={plural(items.length, 'frase')} anuncio={conteo(items.length, 'frase')}>
              <Marcador valor={items.length} tamano={font.size.xs} color={color.textMuted} />
            </ConteoEncabezado>
          }
        />
      </View>
      {/* El aviso flota sobre la lista, nunca sobre el botón de abajo. */}
      <View style={styles.cuerpo}>
        {items.length === 0 ? (
          <View style={styles.vacio}>{vacio}</View>
        ) : (
          <Animated.FlatList
            data={items}
            keyExtractor={claveEntrada}
            renderItem={renderItem}
            itemLayoutAnimation={reducido ? undefined : REACOMODO}
            contentContainerStyle={styles.list}
            ItemSeparatorComponent={Separador}
            ListHeaderComponent={
              <Text style={styles.intro}>
                Las frases que marcaste con estrella. Para apuntes con tus palabras, usa{' '}
                <Text style={styles.enlace} accessibilityRole="link" onPress={() => nav.popTo('Main', { screen: 'Notas' })}>
                  Mis notas
                </Text>
                .
              </Text>
            }
            initialNumToRender={ANIMADAS}
            windowSize={7}
            maxToRenderPerBatch={LOTE}
          />
        )}
        {aviso ? (
          <AvisoDeshacer
            key={aviso.id}
            texto={aviso.tipo === 'quitada' ? 'Quitada de tu mazo' : 'No se pudo actualizar tu mazo. Intenta otra vez.'}
            onDeshacer={aviso.tipo === 'quitada' ? deshacer : undefined}
          />
        ) : null}
      </View>
      {items.some((e) => e.tipo !== 'regla_fonetica') ? (
        <View style={styles.pie}>
          <Button label="Repasar mi mazo" onPress={repasar} full size="lg" />
        </View>
      ) : null}
    </Screen>
  );
}

const claveEntrada = (e: Entry) => String(e.id);

function Separador() {
  return <View style={styles.sep} />;
}

const styles = StyleSheet.create({
  // La lista llega hasta abajo: el respiro va en su contenido.
  pantalla: { paddingBottom: 0 },
  head: { paddingHorizontal: layout.screenPad, paddingTop: layout.screenPad },
  intro: {
    fontFamily: font.family.body,
    fontSize: font.size.nota,
    lineHeight: font.size.nota * 1.45,
    color: color.textMuted,
    marginBottom: space.md,
  },
  enlace: { fontFamily: font.family.bodyStrong, color: color.accent },
  cuerpo: { flex: 1 },
  vacio: { flex: 1, paddingHorizontal: layout.screenPad },
  list: { paddingHorizontal: layout.screenPad, paddingBottom: space.lg },
  sep: { height: space.md },
  pie: { paddingHorizontal: layout.screenPad, paddingVertical: space.md },
});
