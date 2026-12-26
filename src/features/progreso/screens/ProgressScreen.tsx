import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Card, Carga, Fila, Header, IconButton, ListaFilas, Screen, type IconName } from '@/shared/ui';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { FichaJuego } from '@/features/progreso/components/FichaJuego';
import { MundosProgreso } from '@/features/progreso/components/MundosProgreso';
import { PanelProgreso } from '@/features/progreso/components/PanelProgreso';
import { Espectrograma } from '@/features/progreso/components/Espectrograma';
import { JUEGOS_PROGRESO, filasMundo, resumenJuego, textoHablado, type JuegoProgreso } from '@/features/progreso/logic/datos';
import { ICONO_MODO } from '@/shared/navegacion/iconosModo';
import { MODOS } from '@/shared/navegacion/modos';
import { conteo } from '@/domain/texto';
import { color, font, radius, space } from '@/theme';
import { useProgreso } from '@/features/progreso/hooks/useProgreso';

/** Título visible e ícono de cada juego en «Por juego». */
const NOMBRE_JUEGO: Record<JuegoProgreso, string> = {
  colmena: MODOS.colmena.titulo,
  pares: MODOS.pares.titulo,
  caida: MODOS.caida.titulo,
  cazala: MODOS.cazala.titulo,
  pares_minimos: MODOS.pares_minimos.titulo,
};

const ICONO_JUEGO: Record<JuegoProgreso, IconName> = {
  colmena: ICONO_MODO.colmena,
  pares: ICONO_MODO.pares,
  caida: ICONO_MODO.caida,
  cazala: ICONO_MODO.cazala,
  pares_minimos: ICONO_MODO.pares_minimos,
};

/** Las fichas de «Por juego», de dos en dos. */
const FILAS_JUEGOS = [JUEGOS_PROGRESO.slice(0, 2), JUEGOS_PROGRESO.slice(2, 4), JUEGOS_PROGRESO.slice(4)];

/**
 * P-13, el progreso: quién eres y lo que dominas, tus tres datos, las respuestas de las últimas tres semanas, lo que
 * hablaste con Wero, los mundos, los juegos y las dos listas de frases. Las barras se animan al entrar a la vista.
 */
export function ProgressScreen() {
  const { nav, user, scrollY, estiloFundido, carga, refrescar, dias, hoy, sinDias, espectro, seccionMundos, mundosCatalogo } = useProgreso();

  return (
    <Screen scroll scrollY={scrollY} alRefrescar={refrescar}>
      <Header
        title="Tu progreso"
        onBack={() => nav.goBack()}
        right={<IconButton icono="settings" etiqueta="Ajustes" tamano="sm" onPress={() => nav.navigate('Settings')} />}
      />
      <Animated.View style={[styles.bloques, estiloFundido]}>
        <Carga
          carga={carga}
          style={styles.bloques}
          esqueleto={
            <ProveedorEsqueleto etiqueta="Cargando tu progreso" style={styles.bloques}>
              <Hueso height={196} radius={radius.lg} />
              <View style={styles.par}>
                <Hueso height={96} radius={radius.md} style={styles.hueco} />
                <Hueso height={96} radius={radius.md} style={styles.hueco} />
                <Hueso height={96} radius={radius.md} style={styles.hueco} />
              </View>
              <Hueso height={188} radius={radius.lg} />
              <Hueso height={64} radius={radius.lg} />
              <Hueso height={220} radius={radius.lg} />
            </ProveedorEsqueleto>
          }
        >
          {({ stats, dominadas, mundos, niveles, records, hablado }) => {
            const filas = filasMundo(mundosCatalogo(), mundos);
            return (
              <>
                {stats && user ? <PanelProgreso stats={stats} dominadas={dominadas} user={user} onPerfil={() => nav.navigate('PerfilRacha')} /> : null}

                <Animated.View ref={espectro.ref} collapsable={false} onLayout={espectro.alAcomodar}>
                  <Card>
                    <View style={styles.cabeza}>
                      <Text style={styles.titulo} accessibilityRole="header">
                        Respuestas por día
                      </Text>
                      <Text style={styles.suave}>Hoy: {hoy}</Text>
                    </View>
                    {sinDias ? (
                      <Text style={styles.suave}>Todavía no hay días registrados.</Text>
                    ) : (
                      <Espectrograma dias={dias} activo={espectro.visto} />
                    )}
                  </Card>
                </Animated.View>

                <ListaFilas>
                  <Fila
                    icono="microphone"
                    titulo="Hablaste con Wero"
                    detalle={textoHablado(hablado)}
                    onPress={() => nav.popTo('Main', { screen: 'Speak' })}
                  />
                </ListaFilas>

                {filas.length > 0 ? (
                  <Animated.View ref={seccionMundos.ref} collapsable={false} onLayout={seccionMundos.alAcomodar}>
                    <SectionTitle title="Por mundo" variante="etiqueta" />
                    <MundosProgreso
                      filas={filas}
                      activo={seccionMundos.visto}
                      onAbrir={(worldId) => nav.navigate('WorldDetail', { worldId })}
                    />
                  </Animated.View>
                ) : null}

                <View>
                  <SectionTitle title="Por juego" variante="etiqueta" />
                  <View style={styles.cuadricula}>
                    {FILAS_JUEGOS.map((par, r) => (
                      <View key={r} style={styles.par}>
                        {par.map((id) => (
                          <FichaJuego
                            key={id}
                            nombre={NOMBRE_JUEGO[id]}
                            icono={ICONO_JUEGO[id]}
                            resumen={resumenJuego(id, niveles, records)}
                            onPress={() =>
                              id === 'cazala'
                                ? nav.navigate('Cazala')
                                : id === 'pares_minimos'
                                  ? nav.navigate('MinimalPairs', undefined)
                                  : nav.navigate('Niveles', { juego: id })
                            }
                          />
                        ))}
                        {par.length === 1 ? <View style={styles.hueco} /> : null}
                      </View>
                    ))}
                  </View>
                </View>

                {stats ? (
                  <View>
                    <SectionTitle title="Tus frases" variante="etiqueta" />
                    <ListaFilas>
                      <Fila icono="star" tinte="sol" titulo="Mi mazo" detalle={conteo(stats.favoritas, 'guardada')} onPress={() => nav.navigate('Deck')} />
                      <Fila icono="anchor" tinte="error" titulo="Se me atoran" detalle={conteo(stats.atoradas, 'frase')} onPress={() => nav.navigate('Stuck')} />
                    </ListaFilas>
                  </View>
                ) : null}
              </>
            );
          }}
        </Carga>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bloques: { gap: space.md },
  cabeza: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  titulo: { flexShrink: 1, fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  suave: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  cuadricula: { gap: space.sm },
  par: { flexDirection: 'row', gap: space.sm },
  hueco: { flex: 1 },
});
