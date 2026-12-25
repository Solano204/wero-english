import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NOMBRE_NIVEL } from '@/domain/cola';
import { font, layout, radius, space, tono } from '@/theme';
import type { Registro, Vulgaridad } from '@/types';
import { Icon, type IconName } from './Icon';

type Tone = 'neutral' | 'warn' | 'strong' | 'accent' | 'good' | 'dark';

interface Props {
  label: string;
  tone?: Tone;
  /** Un punto de color antes del texto (p. ej. el ámbar de "se me atoran"). */
  punto?: string;
  /** Un ícono antes del texto. */
  icono?: IconName;
  iconoColor?: string;
  /** Lo que va después del texto (p. ej. las estrellas de un nivel). */
  children?: ReactNode;
}

export function Badge({ label, tone = 'neutral', punto, icono, iconoColor, children }: Props) {
  const { fondo, texto } = tono[TONO_DE[tone]];
  return (
    <View style={[styles.wrap, { backgroundColor: fondo }]}>
      {punto ? <View style={[styles.punto, { backgroundColor: punto }]} /> : null}
      {icono ? <Icon name={icono} size="sm" color={iconoColor ?? texto} /> : null}
      <Text style={[styles.text, { color: texto }]} numberOfLines={1}>
        {label}
      </Text>
      {children}
    </View>
  );
}

/**
 * El badge de riesgo social. Es la señal más importante de la tarjeta:
 * el usuario tiene que ver de un vistazo si la frase lo puede meter en
 * problemas, sin leer la nota completa.
 */
export function RiskBadge({ vulgaridad }: { vulgaridad: Vulgaridad }) {
  if (vulgaridad === 0) return null;
  return (
    <Badge
      label={vulgaridad === 2 ? 'Solo con amigos' : 'Cuidado dónde'}
      tone={vulgaridad === 2 ? 'strong' : 'warn'}
    />
  );
}

const REGISTRO_LABEL: Record<Registro, string> = {
  formal: 'Formal',
  neutro: 'Neutro',
  informal: 'Informal',
  muy_informal: 'Muy informal',
};

export function RegistroBadge({ registro }: { registro: Registro }) {
  return <Badge label={REGISTRO_LABEL[registro]} />;
}

export function LevelBadge({ nivel }: { nivel: 1 | 2 | 3 }) {
  return <Badge label={NOMBRE_NIVEL[nivel]} />;
}

const TONO_DE = { neutral: 'gris', warn: 'aviso', strong: 'error', accent: 'marca', good: 'ok', dark: 'oscuro' } as const;

const styles = StyleSheet.create({
  wrap: {
    minHeight: layout.etiqueta,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  punto: { width: 8, height: 8, borderRadius: radius.pill },
  text: { fontSize: font.size.xs, fontFamily: font.family.bodyStrong },
});
