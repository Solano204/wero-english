import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button, Card, Carga, Header, Screen } from '@/shared/ui';
import { AnilloEnVista } from '@/features/juegos/niveles/components/AnilloActual';
import { CONFIGURACION_VISTA } from '@/features/juegos/niveles/hooks/useScrollNivel';
import { EncabezadoNiveles } from '@/features/juegos/niveles/components/EncabezadoNiveles';
import { EsqueletoNiveles } from '@/features/juegos/niveles/components/EsqueletoNiveles';
import { TarjetaSiguiente } from '@/features/juegos/niveles/components/TarjetaSiguiente';
import { type ItemLista } from '@/domain/niveles';
import { ICONO_MODO } from '@/shared/navegacion/iconosModo';
import { MODOS } from '@/shared/navegacion/modos';
import type { ModoId } from '@/types/modos';
import { MuroDesbloqueo } from '@/shared/ui/MuroDesbloqueo';
import { MUROS_ACTIVOS } from '@/config/anuncios';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { aparecer, color, desaparecer, font, radius, shadow, space } from '@/theme';
import { RUTA, useNivelesJuego } from '@/features/juegos/niveles/hooks/useNivelesJuego';

const claveItem = (it: ItemLista) => it.key;

/**
 * El mapa de niveles.
 *
 * Doscientos por juego, en tres tramos (las bandas del juego) de renglones de cinco.
 * Se abren de uno en uno: terminar un nivel abre el siguiente, saques una estrella o
 * tres, y un anuncio abre UN nivel adelantado, el que sigue del siguiente. La lista
 * está virtualizada (no se pintan los doscientos de golpe) y cada tramo lleva su
 * encabezado pegado arriba mientras se recorre.
 */
const TITULOS: Record<string, string> = {
  colmena: 'Colmena',
  pares: 'Pares',
  caida: 'Caída',
  cazala: 'Cázala',
  pares_minimos: 'Pares mínimos',
};

export function NivelesScreen() {
  const { nav, juego, muro, def, carga, siguiente, aviso, lado, items, pegados, getItemLayout, reducido, listaRef, scrollY, alScroll, alMedir, posicionada, lejos, alVisibles, irAlActual, actualEnVista, cuenta, renderItem, extraData, esqueletoEncima } = useNivelesJuego();

  if (!def) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Niveles" />
        <Card>
          <Text style={styles.vacio}>
            No hay niveles cargados para este juego. Corre
            scripts/genera_niveles.py.
          </Text>
        </Card>
      </Screen>
    );
  }

  // Con los 200 jugados no hay nivel que sigue, y sin datos todavía no se sabe cuál es.
  const proximo = carga.datos ? def.niveles[siguiente - 1] : undefined;
  const modo = juego in MODOS ? MODOS[juego as ModoId] : null;

  const contenido = (
    <Screen padded={false} style={styles.pantalla}>
      <EncabezadoNiveles
        titulo={def.nombre}
        descripcion={modo?.corta}
        estrellas={carga.datos ? cuenta : null}
        maximo={def.total * 3}
        scrollY={scrollY}
        onBack={() => nav.goBack()}
      />

      {proximo ? (
        <TarjetaSiguiente
          icono={ICONO_MODO[juego as ModoId]}
          nivel={proximo}
          onJugar={() => {
            const ruta = RUTA[juego];
            if (ruta) nav.navigate(ruta, { nivel: siguiente });
          }}
        />
      ) : null}

      <Carga carga={carga} style={styles.lista} esqueleto={<EsqueletoNiveles lado={lado} conSiguiente />}>
        {() => (
          <View style={styles.lista}>
            {/* Hasta que la lista se posiciona en el nivel actual no se ve: sin esto se vería un destello arriba. */}
            <View style={[styles.lista, { opacity: posicionada ? 1 : 0 }]} onLayout={alMedir}>
              <AnilloEnVista value={actualEnVista}>
                <Animated.FlatList
                  ref={listaRef}
                  data={items}
                  renderItem={renderItem}
                  keyExtractor={claveItem}
                  getItemLayout={getItemLayout}
                  extraData={extraData}
                  stickyHeaderIndices={pegados}
                  onScroll={alScroll}
                  scrollEventThrottle={16}
                  onViewableItemsChanged={alVisibles}
                  viewabilityConfig={CONFIGURACION_VISTA}
                  initialNumToRender={12}
                  maxToRenderPerBatch={8}
                  windowSize={7}
                  showsVerticalScrollIndicator={false}
                  ListFooterComponent={
                    <Text style={styles.pie}>
                      Terminar un nivel abre el siguiente, saques una estrella o tres.
                      {ANUNCIOS_ACTIVOS && MUROS_ACTIVOS
                        ? ' El que sigue del último también se abre con «Ver anuncio y abrir».'
                        : ''}
                      {' '}Rejugar nunca te baja lo que ya tenías.
                    </Text>
                  }
                />
              </AnilloEnVista>
            </View>
            {esqueletoEncima ? (
              <Animated.View
                exiting={reducido ? undefined : desaparecer()}
                style={[StyleSheet.absoluteFill, styles.esqueletoEncima]}
                pointerEvents="none"
              >
                <EsqueletoNiveles lado={lado} />
              </Animated.View>
            ) : null}
          </View>
        )}
      </Carga>

      {/* Sobre la lista: el aviso del anuncio y, si te alejas del nivel actual, un atajo para volver. */}
      <View style={styles.flotante} pointerEvents="box-none">
        {aviso ? (
          <Animated.View
            entering={reducido ? undefined : aparecer()}
            exiting={reducido ? undefined : desaparecer()}
            style={styles.aviso}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text style={styles.avisoTexto}>{aviso}</Text>
          </Animated.View>
        ) : null}
        {posicionada && lejos ? (
          <Animated.View
            entering={reducido ? undefined : aparecer()}
            exiting={reducido ? undefined : desaparecer()}
            pointerEvents="box-none"
          >
            <Button
              label={`Ir al nivel ${siguiente}`}
              variant="secondary"
              icon={lejos === 'abajo' ? 'chevron-down' : 'chevron-up'}
              onPress={irAlActual}
            />
          </Animated.View>
        ) : null}
      </View>
    </Screen>
  );

  // Cada juego se abre una vez y queda abierto para siempre. El muro
  // deja ver los niveles por detras: se ve lo que hay, y eso es justo
  // lo que da ganas de abrirlo.
  return (
    <MuroDesbloqueo
      abierto={muro.abierto}
      puede={muro.puede}
      onDesbloquear={muro.desbloquear}
      nombre={TITULOS[juego] ?? "Este juego"}
      detalle="200 niveles, todos con frases de tu catálogo."
      onVolver={() => nav.goBack()}
    >
      {contenido}
    </MuroDesbloqueo>
  );
}

const styles = StyleSheet.create({
  // La lista llega hasta abajo: el respiro va en su contenido.
  pantalla: { paddingBottom: 0 },
  lista: { flex: 1 },
  esqueletoEncima: { backgroundColor: color.bg },
  // Pegado abajo, sobre la lista.
  flotante: { position: 'absolute', left: 0, right: 0, bottom: space.md, alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  aviso: {
    alignSelf: 'stretch',
    backgroundColor: color.cardVidrio,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    ...shadow.card,
    padding: space.md,
  },
  avisoTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text, textAlign: 'center', lineHeight: font.size.md * 1.5 },
  pie: {
    fontFamily: font.family.body,
    fontSize: font.size.xs,
    color: color.textFaint,
    textAlign: 'center',
    margin: space.lg,
    marginBottom: space.xxxl,
  },
  vacio: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
});
