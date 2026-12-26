import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Icon, Presionable, ProgressBar } from '@/shared/ui';
import { Avatar } from '@/shared/ui/Avatar';
import { Marcador } from '@/shared/ui/fx/Marcador';
import { useCelebracion } from '@/estado/useCelebracion';
import { miles } from '@/domain/texto';
import { esRecordActual, etiquetaMedidor, precisionPct, textoRacha, textoRecord, textoVistas } from '@/features/progreso/logic/datos';
import { color, font, layout, space } from '@/theme';
import type { Dominadas } from '@/data/repos/estadisticas';
import type { Stats, User } from '@/types';
import { CuadroDato } from './CuadroDato';

/** Lo que se dice cuando todavía no hay ninguna frase vista. */
const TEXTO_VACIO = 'Una frase se domina cuando la sigues acertando semanas después.';

interface Props {
  stats: Stats;
  dominadas: Dominadas;
  user: User;
  onPerfil: () => void;
}

/** Arriba de Progreso: quién eres, cuántas frases dominas del catálogo y tus tres datos (racha, récord y precisión). */
export function PanelProgreso({ stats, dominadas, user, onPerfil }: Props) {
  const actual = esRecordActual(stats.racha, stats.rachaMax);
  const celebrar = useCelebracion(actual, user.id, 'record', String(stats.rachaMax));
  const nombre = user.nombre ?? 'Tu cuenta de Google';
  const precision = stats.vistas > 0 ? `${precisionPct(stats.precision)}%` : '—';

  return (
    <View style={styles.bloque}>
      <Card>
        <Presionable
          onPress={onPerfil}
          accessibilityRole="button"
          accessibilityLabel={`${nombre}. Tu racha y tus logros`}
          style={styles.persona}
        >
          <Avatar nombre={nombre} foto={user.foto} lado={56} />
          <View style={styles.textos}>
            <Text style={styles.nombre}>{nombre}</Text>
            <Text style={styles.suave}>Tu racha y tus logros</Text>
          </View>
          <Icon name="chevron-right" size="sm" color={color.textFaint} />
        </Presionable>
        <View accessible accessibilityLabel={etiquetaMedidor(dominadas.dominadas, dominadas.total, stats.vistas)} style={styles.dominadas}>
          <Text style={styles.suave}>Frases dominadas</Text>
          <View style={styles.cifra}>
            <Marcador valor={dominadas.dominadas} tamano={font.size.display} color={color.text} />
            <Text style={styles.total}>de {miles(dominadas.total)}</Text>
          </View>
          <ProgressBar value={dominadas.dominadas} total={dominadas.total} tint={color.correct} height={8} />
          <Text style={styles.suave}>{stats.vistas > 0 ? textoVistas(stats.vistas) : TEXTO_VACIO}</Text>
        </View>
      </Card>
      <View style={styles.datos}>
        <CuadroDato
          icono="fire"
          iconoColor={color.riskWarn}
          valor={String(stats.racha)}
          etiqueta={stats.racha === 1 ? 'día seguido' : 'días seguidos'}
          accessibilityLabel={textoRacha(stats.racha) ?? 'Sin racha por ahora'}
        />
        <CuadroDato
          icono="star"
          iconoColor={color.star}
          valor={String(stats.rachaMax)}
          etiqueta="tu récord"
          accessibilityLabel={textoRecord(stats.racha, stats.rachaMax) ?? 'Todavía sin récord'}
          celebrar={celebrar}
        />
        <CuadroDato
          icono="target"
          iconoColor={color.accent}
          valor={precision}
          etiqueta="precisión"
          accessibilityLabel={stats.vistas > 0 ? `Precisión: ${precision}` : 'Precisión: todavía sin datos'}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bloque: { gap: space.md },
  persona: { minHeight: layout.tapMin, flexDirection: 'row', alignItems: 'center', gap: space.md },
  textos: { flex: 1 },
  nombre: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  suave: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
  dominadas: { gap: space.xs },
  cifra: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  total: { fontFamily: font.family.bodySemi, fontSize: font.size.md, color: color.textMuted },
  datos: { flexDirection: 'row', gap: space.sm },
});
