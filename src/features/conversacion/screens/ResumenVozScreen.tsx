import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { resumenDe, textoReloj, type ErrorRepaso } from '@/domain/resumenVoz';
import { useAuthStore } from '@/estado/useAuthStore';
import { leerHistorialVoz } from '@/services/historialVoz';
import { useCarga } from '@/shared/hooks/useCarga';
import { Button, Card, Carga, EmptyState, Header, IconButton, Screen, TituloGrande } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { color, font, radius, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Cómo fue una conversación: cuánto duró, cuántas frases y qué repasar. Todo sale de lo que se dijo. */
export function ResumenVozScreen() {
  const nav = useNavigation<Nav>();
  const { inicio } = useRoute<RouteProp<RootStackParams, 'ResumenVoz'>>().params;
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const carga = useCarga(
    async () => (usuarioId === null ? null : ((await leerHistorialVoz(usuarioId)).find((c) => c.inicio === inicio) ?? null)),
    [usuarioId, inicio],
    { esVacio: (c) => c === null }
  );
  const practicar = (errores: ErrorRepaso[]) => {
    const unicas = new Map(errores.map((e) => [e.frase, e.porque]));
    nav.navigate('VozAlta', { frases: [...unicas].map(([frase, nota]) => ({ frase, nota })) });
  };

  return (
    <Screen>
      <Header title="Tu conversación" onClose={() => nav.goBack()} />
      <Carga carga={carga} style={styles.lleno} vacio={<EmptyState icon="microphone" title="Esa conversación ya no está en este teléfono" />}>
        {(conversacion) => {
          if (!conversacion) return null;
          const { frases, bien, errores } = resumenDe(conversacion.lineas);
          return (
            <>
              <FlatList
                data={errores}
                keyExtractor={(_, i) => String(i)}
                renderItem={({ item, index }) => <FilaRepaso numero={index + 1} error={item} onPracticar={() => practicar([item])} />}
                style={styles.lleno}
                contentContainerStyle={styles.lista}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={
                  <View style={styles.cabeza}>
                    <TituloGrande titulo="¡Buen trabajo!" subtitulo={conversacion.palabra ? `Practicaste: ${conversacion.palabra}` : 'Así te fue platicando con Wero en inglés.'} />
                    <View style={styles.datos}>
                      {conversacion.segundos ? <Dato valor={textoReloj(conversacion.segundos)} etiqueta="hablando" /> : null}
                      <Dato valor={String(frases)} etiqueta={frases === 1 ? 'frase' : 'frases'} />
                      <Dato valor={String(bien)} etiqueta={bien === 1 ? 'bien dicha' : 'bien dichas'} bien />
                    </View>
                    {errores.length > 0 ? <SectionTitle title={errores.length === 1 ? 'Repasa esta' : `Repasa estas ${errores.length}`} variante="etiqueta" /> : null}
                  </View>
                }
                ListEmptyComponent={
                  <Text style={styles.sinErrores}>{bien > 0 ? 'Wero no encontró errores que repasar.' : 'En esta conversación no hay frases revisadas.'}</Text>
                }
              />
              <View style={styles.acciones}>
                {errores.length > 0 ? <Button label={errores.length === 1 ? 'Practicarla en voz alta' : 'Practicarlas en voz alta'} size="lg" onPress={() => practicar(errores)} full /> : null}
                <Button label="Ver la conversación completa" variant="secondary" onPress={() => nav.goBack()} full />
              </View>
            </>
          );
        }}
      </Carga>
    </Screen>
  );
}

function Dato({ valor, etiqueta, bien = false }: { valor: string; etiqueta: string; bien?: boolean }) {
  return (
    <Card compacta style={styles.dato}>
      <View accessible accessibilityLabel={`${valor} ${etiqueta}`}>
        <Text style={[styles.valor, bien && styles.valorBien]}>{valor}</Text>
        <Text style={styles.etiqueta}>{etiqueta}</Text>
      </View>
    </Card>
  );
}

function FilaRepaso({ numero, error, onPracticar }: { numero: number; error: ErrorRepaso; onPracticar: () => void }) {
  return (
    <Card compacta>
      <View style={styles.fila}>
        <View style={styles.numero}>
          <Text style={styles.numeroTexto}>{numero}</Text>
        </View>
        <View style={styles.textos}>
          <Text style={styles.cambio} accessibilityLabel={`Dijiste ${error.dijo}. Se dice ${error.correcto}`}>
            <Text style={styles.dijo}>{error.dijo}</Text> <Text style={styles.correcto}>{error.correcto}</Text>
          </Text>
          <Text style={styles.porque}>{error.porque}</Text>
        </View>
        <IconButton icono="microphone" etiqueta={`Practicar: ${error.frase}`} tamano="sm" tono="acento" onPress={onPracticar} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  lleno: { flex: 1 },
  cabeza: { gap: space.lg },
  datos: { flexDirection: 'row', gap: space.sm },
  dato: { flex: 1 },
  valor: { fontFamily: font.family.display, fontSize: font.size.xl, color: color.text, fontVariant: ['tabular-nums'] },
  valorBien: { color: color.correct },
  etiqueta: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  lista: { gap: space.sm, paddingBottom: space.md },
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  numero: { width: 28, height: 28, borderRadius: radius.pill, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' },
  numeroTexto: { fontFamily: font.family.heading, fontSize: font.size.sm, color: color.accent },
  textos: { flex: 1, gap: space.xs },
  cambio: { fontFamily: font.family.body, fontSize: font.size.fila, lineHeight: font.size.fila * 1.4, color: color.text },
  dijo: { color: color.wrong, textDecorationLine: 'line-through' },
  correcto: { fontFamily: font.family.bodyStrong, color: color.correct },
  porque: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  sinErrores: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted },
  acciones: { gap: space.sm, paddingTop: space.sm },
});
