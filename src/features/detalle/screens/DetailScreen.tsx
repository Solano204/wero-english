import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Badge, Card, Carga, EmptyState, Header, Icon, LevelBadge, Presionable, RiskBadge, Screen } from '@/shared/ui';
import { MarcoImagen } from '@/shared/ui/MarcoImagen';
import { useHayMedio } from '@/shared/hooks/useHayMedio';
import { Hueso, HuesoImagen, HuesoTexto, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { Aparece } from '@/features/detalle/components/Aparece';
import { BotonGuardar } from '@/shared/ui/BotonGuardar';
import { CuandoNoDecirla } from '@/features/detalle/components/CuandoNoDecirla';
import { EscalaRegistro } from '@/features/detalle/components/EscalaRegistro';
import { FilaDondeVive } from '@/features/detalle/components/FilaDondeVive';
import { HeroeFrase } from '@/features/detalle/components/HeroeFrase';
import { color, font, layout, motionDuration, motionEntrada, radius, seccion, space, type WorldId } from '@/theme';
import { mismoTexto } from '@/domain/texto';
import { useDetalleFrase } from '@/features/detalle/hooks/useDetalleFrase';

/** Separa variantes de traducción en píldoras legibles cuando vienen listadas en `entry.spanish`. */
function dividirVariantes(texto: string): string[] {
  return texto
    .split(/[·;/\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * P-12, la ficha completa de una frase (mockups 13 y 14).
 *
 * Tarjetas de vidrio escarchado sobre fondo claro `#F5F8FF`: tarjeta héroe arriba con audio
 * y aviso ámbar si tiene lenguaje fuerte, escala de registro, advertencia «Cuándo NO decirla»,
 * tarjetas agrupadas para nota, variantes de traducción, versión sin groserías con toggle
 * «Esconder groserías» y dónde vive. Pantalla de pila: conserva `< Atrás` sin barra de pestañas.
 */
export function DetailScreen() {
  const {
    nav,
    top,
    scrollY,
    carga,
    entry,
    fav,
    pulso,
    entradaAnim,
    alternar,
    modoLimpio,
    alternarModoLimpio,
    mundosCatalogo,
  } = useDetalleFrase();
  const hayImagen = useHayMedio(entry?.imagen ?? null);

  if (!entry) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} />
        <Carga
          carga={carga}
          vacio={<EmptyState icon="warning" title="No se encontró la frase." />}
          esqueleto={
            <ProveedorEsqueleto etiqueta="Cargando la frase" style={styles.esqueletoRaiz}>
              <HuesoImagen style={styles.esqueletoImagen} />
              <View style={styles.esqueletoCuerpo}>
                <Hueso width="85%" height={26} />
                <Hueso width="60%" height={18} />
                <View style={styles.esqueletoChips}>
                  <Hueso width={70} height={24} radius={radius.pill} />
                  <Hueso width={90} height={24} radius={radius.pill} />
                </View>
                <HuesoTexto lineas={3} style={styles.esqueletoTexto} />
              </View>
            </ProveedorEsqueleto>
          }
        >
          {() => null}
        </Carga>
      </Screen>
    );
  }

  const tieneVariantes = !mismoTexto(entry.spanish, entry.spanish_main);
  const variantes = tieneVariantes ? dividirVariantes(entry.spanish) : [];
  const tieneNeutro =
    entry.vulgaridad > 0 && !mismoTexto(entry.es_neutro, entry.spanish_main);
  const mundo = mundosCatalogo().find((m) => m.id === entry.mundo);
  const tinteMundo = color.world[entry.mundo as WorldId] ?? color.accent;
  const mostrarImagen = Boolean(entry.imagen) && hayImagen;

  return (
    <Animated.View style={[styles.raiz, entradaAnim]}>
      <Screen
        scroll
        padded={false}
        edges={['bottom']}
        scrollY={scrollY}
        encabezado={
          <View style={[styles.encabezado, { paddingTop: top + space.xs }]} pointerEvents="box-none">
            <Presionable
              onPress={() => nav.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Atrás"
              style={styles.atrasBtn}
            >
              <Icon name="back" size="md" color={color.accent} />
              <Text style={styles.atrasTexto}>Atrás</Text>
            </Presionable>
          </View>
        }
        footer={<BotonGuardar guardada={fav} pulso={pulso} onPress={alternar} />}
      >
        <View style={{ height: top + space.xs + layout.tapMin }} />

        {mostrarImagen ? (
          <View style={styles.marcoZona}>
            <MarcoImagen
              path={entry.imagen}
              tinte={tinteMundo}
              mundo={entry.mundo}
              scrollY={scrollY}
              zoomEntrada
            />
          </View>
        ) : null}

        <View style={styles.cuerpo}>
          <HeroeFrase entry={entry} />

          <View style={styles.fila}>
            <Aparece scrollY={scrollY} retraso={motionEntrada.detalleRegistro}>
              <View style={styles.registro}>
                <EscalaRegistro
                  registro={entry.registro}
                  vulgaridad={entry.vulgaridad}
                  retraso={motionEntrada.detalleRegistro + motionDuration.base}
                />
                <View style={styles.chips}>
                  <LevelBadge nivel={entry.nivel} />
                  {entry.vigencia === 'efimera' ? (
                    <Badge label="Puede pasar de moda" tone="warn" small />
                  ) : null}
                  {entry.vulgaridad === 1 ? <RiskBadge vulgaridad={entry.vulgaridad} /> : null}
                </View>
              </View>
            </Aparece>
          </View>

          {entry.no_usar_cuando ? (
            <View style={styles.bloque}>
              <Aparece scrollY={scrollY} retraso={motionEntrada.detalleAviso}>
                <CuandoNoDecirla texto={entry.no_usar_cuando} />
              </Aparece>
            </View>
          ) : null}

          <Aparece scrollY={scrollY} retraso={motionEntrada.detalleContexto}>
            {entry.note ? (
              <Card compacta style={styles.bloque}>
                <Text style={styles.cardTitulo}>Nota</Text>
                <Text style={styles.cardCuerpo}>{entry.note}</Text>
              </Card>
            ) : null}

            {tieneVariantes ? (
              <Card compacta style={styles.bloque}>
                <Text style={styles.cardTitulo}>Otras formas de traducirla</Text>
                {variantes.length > 1 ? (
                  <View style={styles.pildoras}>
                    {variantes.map((v) => (
                      <View key={v} style={styles.pildora}>
                        <Text style={styles.pildoraTexto}>{v}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.cardCuerpo}>{entry.spanish}</Text>
                )}
              </Card>
            ) : null}

            {tieneNeutro || entry.vulgaridad > 0 ? (
              <Card compacta style={styles.bloque}>
                {tieneNeutro ? (
                  <View style={styles.bloqueInterno}>
                    <Text style={styles.cardTitulo}>Versión sin groserías</Text>
                    <Text style={styles.neutroTexto}>{entry.es_neutro}</Text>
                  </View>
                ) : null}
                {tieneNeutro ? <View style={styles.divisor} /> : null}
                <View style={styles.toggleFila}>
                  <Text style={styles.toggleLabel}>Esconder groserías</Text>
                  <Switch
                    value={modoLimpio}
                    onValueChange={alternarModoLimpio}
                    trackColor={{ false: color.surfaceHigh, true: color.primario }}
                    thumbColor={color.onPrimario}
                    accessibilityLabel="Esconder groserías"
                  />
                </View>
              </Card>
            ) : null}

            {entry.vulgar_marks.length > 0 ? (
              <Card compacta style={styles.bloque}>
                <Text style={styles.cardTitulo}>Palabras fuertes</Text>
                <Text style={styles.cardCuerpo}>{entry.vulgar_marks.join(' · ')}</Text>
              </Card>
            ) : null}

            <View style={styles.bloque}>
              <Text style={styles.seccionLabel}>Dónde vive</Text>
              <FilaDondeVive
                nombre={mundo?.nombre ?? entry.mundo}
                bloque={entry.block}
                tinte={tinteMundo}
                mundo={entry.mundo}
                onPress={() => nav.navigate('WorldDetail', { worldId: entry.mundo })}
              />
            </View>
          </Aparece>
        </View>
      </Screen>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Cuadrado, como `MarcoImagen` sin medidas fijas.
  esqueletoImagen: { aspectRatio: 1 },
  esqueletoRaiz: { flex: 1 },
  esqueletoCuerpo: { paddingHorizontal: layout.screenPad, paddingTop: space.lg, gap: space.md },
  esqueletoChips: { flexDirection: 'row', gap: space.sm },
  esqueletoTexto: { marginTop: space.md },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPad,
  },
  atrasBtn: {
    minHeight: layout.tapMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingRight: space.md,
  },
  atrasTexto: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.md,
    color: color.accent,
  },
  raiz: { flex: 1 },
  marcoZona: { paddingHorizontal: layout.screenPad, paddingTop: space.sm, marginBottom: space.md },
  cuerpo: { paddingHorizontal: layout.screenPad, paddingTop: space.xs },
  fila: { marginTop: seccion.entre },
  registro: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, marginBottom: seccion.escalaAbajo },
  chips: { alignItems: 'flex-end', gap: space.xs },
  bloque: { marginTop: seccion.entre },
  bloqueInterno: { gap: space.xs },
  cardTitulo: {
    fontSize: font.size.xs,
    color: color.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontFamily: font.family.bodyStrong,
  },
  cardCuerpo: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.text,
    lineHeight: font.size.md * 1.5,
  },
  pildoras: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pildora: {
    backgroundColor: color.surfaceHigh,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  pildoraTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    color: color.text,
  },
  neutroTexto: {
    fontFamily: font.family.heading,
    fontSize: font.size.lg,
    color: color.text,
  },
  divisor: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.border,
  },
  toggleFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    minHeight: layout.tapMin,
  },
  toggleLabel: {
    flex: 1,
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.text,
  },
  seccionLabel: {
    fontSize: font.size.xs,
    color: color.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontFamily: font.family.bodyStrong,
    marginBottom: seccion.tituloAbajo,
  },
});
