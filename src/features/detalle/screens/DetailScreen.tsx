import React from 'react';
import { Linking, StyleSheet, Switch, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { nombreDePack } from '@/data/contenido';
import { CORREO_COMUNIDAD } from '@/config/legal';
import { enlaceQuitar, esComunidad } from '@/domain/comunidad';
import { sinEsperar } from '@/services/fallas';
import type { Entry } from '@/types';
import { origenDeFrase } from '@/domain/notas';
import { Badge, BotonNota, Button, Card, Carga, EmptyState, Header, LevelBadge, RiskBadge, Screen } from '@/shared/ui';
import { Hueso, HuesoTexto, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { Aparece } from '@/features/detalle/components/Aparece';
import { BotonGuardar } from '@/shared/ui/BotonGuardar';
import { CuandoNoDecirla } from '@/features/detalle/components/CuandoNoDecirla';
import { EscalaRegistro } from '@/features/detalle/components/EscalaRegistro';
import { FilaDondeVive } from '@/features/detalle/components/FilaDondeVive';
import { HeroeFrase, LADO_IMAGEN } from '@/features/detalle/components/HeroeFrase';
import { color, font, layout, motionEntrada, radius, space } from '@/theme';
import { mismoTexto } from '@/domain/texto';
import { useDetalleFrase } from '@/features/detalle/hooks/useDetalleFrase';

/** Separa variantes de traducción en píldoras legibles cuando vienen listadas en `entry.spanish`. */
function dividirVariantes(texto: string): string[] {
  return texto
    .split(/[·;/\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function pedirQuitar(e: Entry): void {
  if (CORREO_COMUNIDAD) sinEsperar(Linking.openURL(enlaceQuitar(CORREO_COMUNIDAD, e.id, e.phrase)), 'comunidad:quitar');
}

/**
 * P-12, la ficha completa de una frase: la tarjeta con la frase y sus audios, el registro y dónde vive, y debajo lo
 * que haya de ella (cuándo no decirla, nota, otras traducciones, versión neutra). «Guardar» va fijo abajo.
 */
export function DetailScreen() {
  const {
    nav,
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

  if (!entry) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Frase" />
        <Carga
          carga={carga}
          vacio={<EmptyState icon="warning" title="No se encontró la frase." />}
          esqueleto={
            <ProveedorEsqueleto etiqueta="Cargando la frase" style={styles.esqueletoRaiz}>
              <View style={styles.esqueletoCard}>
                <Hueso width={LADO_IMAGEN} height={LADO_IMAGEN} style={styles.esqueletoImagen} />
                <Hueso width="85%" height={26} />
                <Hueso width="60%" height={18} />
                <HuesoTexto lineas={2} />
              </View>
              <View style={styles.esqueletoCard}>
                <Hueso width="30%" height={16} />
                <Hueso width="100%" height={36} radius={radius.sm} />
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
  const tieneAvisos = entry.vigencia === 'efimera' || entry.vulgaridad === 1;

  return (
    <Animated.View style={[styles.raiz, entradaAnim]}>
      <Screen
        scroll
        style={styles.cuerpo}
        scrollY={scrollY}
        footer={<BotonGuardar guardada={fav} pulso={pulso} onPress={alternar} />}
      >
        <Header onBack={() => nav.goBack()} title="Frase" subtitle={nombreDePack(entry.pack_final)} right={<BotonNota origen={origenDeFrase(entry)} tono="claro" />} />
        <HeroeFrase entry={entry} scrollY={scrollY} />
        {CORREO_COMUNIDAD && esComunidad(entry.id) ? (
          <Button
            variant="ghost"
            size="sm"
            label="¿Es tu frase? Pide que la quitemos"
            onPress={() => pedirQuitar(entry)}
          />
        ) : null}

        <Aparece scrollY={scrollY} retraso={motionEntrada.detalleRegistro}>
          <Card>
            <View style={styles.cabeza}>
              <Text style={styles.cardTitulo}>Registro</Text>
              <LevelBadge nivel={entry.nivel} />
            </View>
            <EscalaRegistro registro={entry.registro} vulgaridad={entry.vulgaridad} />
            {tieneAvisos ? (
              <View style={styles.pildoras}>
                {entry.vigencia === 'efimera' ? <Badge label="Puede pasar de moda" tone="warn" /> : null}
                {entry.vulgaridad === 1 ? <RiskBadge vulgaridad={entry.vulgaridad} /> : null}
              </View>
            ) : null}
            <View style={styles.divisor} />
            <Text style={styles.cardTitulo}>Dónde vive</Text>
            <FilaDondeVive
              nombre={mundo?.nombre ?? entry.mundo}
              bloque={entry.block}
              mundo={entry.mundo}
              onPress={() => nav.navigate('WorldDetail', { worldId: entry.mundo })}
            />
          </Card>
        </Aparece>

        {entry.no_usar_cuando ? (
          <Aparece scrollY={scrollY} retraso={motionEntrada.detalleAviso}>
            <CuandoNoDecirla texto={entry.no_usar_cuando} />
          </Aparece>
        ) : null}

        <Aparece scrollY={scrollY} retraso={motionEntrada.detalleContexto}>
          <View style={styles.contexto}>
            {entry.note ? (
              <Card>
                <Text style={styles.cardTitulo}>Nota</Text>
                <Text style={styles.cardCuerpo}>{entry.note}</Text>
              </Card>
            ) : null}

            {tieneVariantes ? (
              <Card>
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
              <Card>
                {tieneNeutro ? (
                  <View style={styles.bloqueInterno}>
                    <Text style={styles.cardTitulo}>Versión neutra</Text>
                    <Text style={styles.neutroTexto}>{entry.es_neutro}</Text>
                  </View>
                ) : null}
                {tieneNeutro ? <View style={styles.divisor} /> : null}
                <View style={styles.toggleFila}>
                  <Text style={styles.toggleLabel}>Modo limpio</Text>
                  <Switch
                    value={modoLimpio}
                    onValueChange={alternarModoLimpio}
                    trackColor={{ false: color.surfaceHigh, true: color.primario }}
                    thumbColor={color.onPrimario}
                    accessibilityLabel="Modo limpio"
                  />
                </View>
              </Card>
            ) : null}

            {entry.vulgar_marks.length > 0 ? (
              <Card>
                <Text style={styles.cardTitulo}>Muy coloquial</Text>
                <Text style={styles.cardCuerpo}>{entry.vulgar_marks.join(' · ')}</Text>
              </Card>
            ) : null}
          </View>
        </Aparece>
      </Screen>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  cuerpo: { gap: space.md },
  esqueletoRaiz: { gap: space.md },
  esqueletoCard: { backgroundColor: color.cardVidrio, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  esqueletoImagen: { alignSelf: 'center' },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  contexto: { gap: space.md },
  bloqueInterno: { gap: space.xs },
  cardTitulo: { fontFamily: font.family.heading, fontSize: font.size.nota, color: color.text },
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
    height: 1,
    backgroundColor: color.surfaceAlt,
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
});
