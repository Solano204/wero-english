import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Carga, Header, Icon, Screen } from '@/shared/ui';
import { BUNDLED_COUNT } from '@/services/media';
import { acento, color, font, space } from '@/theme';
import { useDiagnostico } from '@/features/ajustes/hooks/useDiagnostico';

/**
 * Diagnóstico de datos.
 *
 * Dice exactamente qué JSON está vacío. Sin esto, una app sin contenido
 * se ve igual que una app rota, y no hay forma de saber cuál es.
 */
export function DiagnosticsScreen() {
  const { nav, health, fallosMigracion, carga } = useDiagnostico();

  return (
    <Screen scroll>
      <Header onBack={() => nav.goBack()} title="Diagnóstico" />

      <Text style={styles.intro}>
        Si algo sale en rojo, cierra la app y ábrela otra vez. Si sigue igual, copia el reporte de errores desde Ajustes y mándalo.
      </Text>

      <Carga carga={carga}>
        {({ enDb, mb, cola }) => (
          <>
            <Text style={styles.seccionLabel}>Datos de la app</Text>
            <Card compacta style={styles.card}>
              <Line label="Frases y palabras" value={String(enDb)} />
              <View style={styles.divisor} />
              <Line label="Audios e imágenes incluidos" value={String(BUNDLED_COUNT)} />
              <View style={styles.divisor} />
              <Line label="Descargado" value={`${mb.toFixed(1)} MB`} />
              <View style={styles.divisor} />
              <Line
                label="Repaso: por hoy / aprendiendo / sin terminar"
                value={cola ? `${cola.vencidas} / ${cola.aprendizaje} / ${cola.fantasma}` : '…'}
              />
            </Card>
          </>
        )}
      </Carga>

      <Text style={[styles.seccionLabel, styles.seccionArriba]}>Tu avance</Text>
      <Card compacta style={styles.card}>
        <View style={styles.row}>
          <Icon
            name={fallosMigracion.length === 0 ? 'check' : 'warning'}
            size="md"
            color={fallosMigracion.length === 0 ? color.accent : acento.terracota}
          />
          <Text style={styles.name}>
            {fallosMigracion.length === 0
              ? 'Tu avance está al día'
              : 'Tu avance no se actualizó bien. Cierra la app y ábrela otra vez.'}
          </Text>
        </View>
      </Card>

      <Text style={[styles.seccionLabel, styles.seccionArriba]}>Contenido</Text>
      <Card compacta style={styles.card}>
        {health.map((h, i) => (
          <React.Fragment key={h.name}>
            {i > 0 ? <View style={styles.divisor} /> : null}
            <View style={styles.row}>
              <Icon name={h.ok ? 'check' : 'warning'} size="md" color={h.ok ? color.accent : acento.terracota} />
              <Text style={styles.name}>{h.name.replace(/\.json$/, '').replace(/_/g, ' ')}</Text>
              <Text style={styles.count}>{h.count}</Text>
            </View>
          </React.Fragment>
        ))}
      </Card>
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={styles.lineValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    lineHeight: font.size.md * 1.6,
    marginBottom: space.lg,
  },
  seccionLabel: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: space.sm,
  },
  seccionArriba: { marginTop: space.lg },
  card: { gap: space.sm },
  divisor: { height: StyleSheet.hairlineWidth, backgroundColor: color.border },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.xs,
  },
  name: { flex: 1, fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  count: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.accent },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  lineLabel: { flex: 1, fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  lineValue: {
    fontSize: font.size.sm,
    color: color.accent,
    fontFamily: font.family.bodyStrong,
  },
});
