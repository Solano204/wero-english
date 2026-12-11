import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, EmptyState, ErrorCarga, Header, Screen, Presionable } from '@/shared/ui';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { AudioButton } from '@/shared/ui/AudioButton';
import { color, font, radius, space } from '@/theme';
import { useContracciones } from '@/features/sonidos/hooks/useContracciones';

/**
 * P-19, "cómo suena de verdad".
 *
 * Casi todo el contenido de esta pantalla ya vivía en el catálogo: son
 * las 75 entradas del volumen 11 agrupadas en cinco categorías. Lo único
 * nuevo es el ejercicio Cázala, que está en su propia pantalla.
 */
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

  return (
    <Screen scroll>
      <Header
        onBack={() => nav.goBack()}
        title="Cómo suena de verdad"
        subtitle={`${content.contracciones.total_reducciones} reducciones`}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {grupos.map((g) => (
          <Presionable
            key={g.id}
            onPress={() => setActivo(g.id)}
            style={[styles.tab, activo === g.id && styles.tabOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activo === g.id }}
          >
            <Text
              style={[styles.tabText, activo === g.id && styles.tabTextOn]}
            >
              {g.nombre}
            </Text>
          </Presionable>
        ))}
      </ScrollView>

      {grupo ? <Text style={styles.desc}>{grupo.descripcion}</Text> : null}

      {carga.estado === 'error' ? (
        <ErrorCarga onReintentar={carga.reintentar} />
      ) : cargando ? (
        carga.demora ? (
          <ProveedorEsqueleto etiqueta="Cargando las reducciones" style={styles.list}>
            {Array.from({ length: 5 }, (_, i) => (
              <Card key={i} style={styles.item}>
                <View style={styles.itemHead}>
                  <View style={styles.itemText}>
                    <Hueso width="60%" height={20} />
                    <Hueso width={40} height={12} />
                    <Hueso width="50%" height={16} />
                  </View>
                  <Hueso width={36} height={36} radius={radius.pill} />
                </View>
                <View style={styles.practice}>
                  <Hueso width={88} height={36} radius={radius.pill} />
                  <Hueso width={72} height={36} radius={radius.pill} />
                </View>
              </Card>
            ))}
          </ProveedorEsqueleto>
        ) : null
      ) : (
        <>
          {/* Sin fundido de entrada: arrancaba en opacidad 0 y, si no corría, la lista cargada no se veía. */}
          <View style={styles.list}>
            {entries.map((e) => (
              <Card key={e.id} style={styles.item}>
                <View style={styles.itemHead}>
                  <View style={styles.itemText}>
                    <Text style={styles.written}>{e.phrase_tts}</Text>
                    <Text style={styles.arrow}>suena</Text>
                    <Text style={styles.spoken}>{e.phrase_alt ?? e.phrase}</Text>
                  </View>
                  <AudioButton path={e.audio_en} size="sm" />
                </View>

                {e.ipa ? <Text style={styles.ipa}>{e.ipa}</Text> : null}
                {e.note ? <Text style={styles.note}>{e.note}</Text> : null}

                {e.palabras_practica.length > 0 ? (
                  <View style={styles.practice}>
                    {e.palabras_practica.map((p) => (
                      <View key={p.palabra} style={styles.pill}>
                        <AudioButton path={p.audio} size="sm" />
                        <Text style={styles.pillText}>{p.palabra}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>
            ))}
          </View>

          <Button
            label="Probar con Cázala"
            onPress={() => nav.navigate('Cazala')}
            style={styles.cta}
            full
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { gap: space.xs, paddingVertical: space.sm, paddingRight: space.lg },
  tab: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.cardVidrio,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
  },
  tabOn: { backgroundColor: color.accentSoft, borderColor: color.primario },
  tabText: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  tabTextOn: { color: color.accent, fontFamily: font.family.bodyStrong },

  desc: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.textMuted, marginTop: space.xs },
  list: { gap: space.sm, marginTop: space.md },
  item: { gap: space.sm },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  itemText: { flex: 1, gap: space.xs },
  written: {
    fontSize: font.size.lg,
    color: color.text,
    fontFamily: font.family.heading,
  },
  arrow: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  spoken: { fontFamily: font.family.body, fontSize: font.size.md, color: color.accent },
  ipa: { fontFamily: font.family.ipa, fontSize: font.size.sm, color: color.textMuted },
  note: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    color: color.textMuted,
    lineHeight: font.size.sm * 1.5,
  },
  practice: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: color.surfaceHigh,
    borderRadius: radius.pill,
    paddingRight: space.md,
  },
  pillText: { flexShrink: 1, fontFamily: font.family.body, fontSize: font.size.sm, color: color.text },
  cta: { marginTop: space.xl },
});
