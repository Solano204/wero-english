import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Icon } from '@/shared/ui';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import type { EstadoRutina } from '@/data/repos/rutina';
import { RUTINA_NO_DOMINADAS, RUTINA_REPASO, TOTAL_RUTINA } from '@/domain/rutina';
import { color, font, radius, space } from '@/theme';

interface Props {
  rutina: EstadoRutina | null;
  cargando: boolean;
  onEmpezar: () => void;
}

/**
 * Tarjeta principal de «Tu rutina de hoy»: 10 frases mezcladas que cambian
 * cada día y se pueden repetir después de completarse.
 */
export function TarjetaRutina({ rutina, cargando, onEmpezar }: Props) {
  if (cargando) {
    return (
      <ProveedorEsqueleto etiqueta="Cargando tu rutina de hoy" mostrarEtiqueta={false}>
        <Hueso height={132} radius={radius.lg} />
      </ProveedorEsqueleto>
    );
  }

  if (!rutina || rutina.total === 0) return null;

  const hecha = rutina.hecha;

  return (
    <Card elevated style={styles.card}>
      <View style={styles.cabecera}>
        <Text style={styles.titulo} accessibilityRole="header">
          Tu rutina de hoy
        </Text>
        <View style={[styles.badge, hecha ? styles.badgeHecha : styles.badgePendiente]}>
          {hecha ? <Icon name="check" size="sm" color={color.correct} /> : null}
          <Text style={[styles.badgeTexto, hecha ? styles.badgeTextoHecha : styles.badgeTextoPendiente]}>
            {hecha ? 'Hecha hoy' : `${rutina.total} frases`}
          </Text>
        </View>
      </View>

      <Text style={styles.descripcion}>
        {hecha
          ? `Ya completaste tu rutina de hoy (${rutina.total} frases). Puedes repetirla si quieres.`
          : `${TOTAL_RUTINA} frases al azar: ${RUTINA_NO_DOMINADAS} por dominar y ${RUTINA_REPASO} de repaso.`}
      </Text>

      <Button
        label={hecha ? 'Repetir rutina' : 'Empezar rutina'}
        icon={hecha ? 'repeat' : 'play'}
        variant={hecha ? 'secondary' : 'primary'}
        onPress={onEmpezar}
        full
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgePendiente: { backgroundColor: color.accentSoft, borderColor: color.accentBorde },
  badgeHecha: { backgroundColor: color.correctSoft, borderColor: color.correct },
  badgeTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs },
  badgeTextoPendiente: { color: color.accent },
  badgeTextoHecha: { color: color.correct },
  descripcion: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    lineHeight: font.size.md * 1.45,
  },
});
