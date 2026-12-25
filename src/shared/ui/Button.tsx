import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native';
import { acento, color, font, layout, radius, space } from '@/theme';
import * as haptics from '@/services/haptics';
import { Icon, type IconName } from './Icon';
import { Presionable } from './Presionable';

type Variant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface BaseProps {
  /** Para cuando el efecto de tocar no es obvio por el label. */
  accessibilityHint?: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  full?: boolean;
  /** Va antes del texto, con gap 8 y centrado. */
  icon?: IconName;
  /** Pone el ícono después del texto (las flechas de "seguir"). */
  iconAlFinal?: boolean;
  /** Reemplaza al ícono por algo propio (una estrella que se anima). Va donde iría `icon` y sigue `iconAlFinal`. */
  iconNode?: ReactNode;
  /** Algo propio después del texto (un contador que rueda). Es decorativo: el lector oye `accessibilityLabel`. */
  sufijo?: ReactNode;
  style?: ViewStyle;
  /** Capa decorativa detrás de la etiqueta, recortada por el borde del botón (reflejo, onda). */
  fondo?: ReactNode;
  onPressIn?: (e: GestureResponderEvent) => void;
  /** Intensidad del háptico al soltar. Ligero por omisión. */
  haptico?: 'ligero' | 'medio';
}

/** Un botón solo con ícono no tiene texto que leer: su etiqueta es obligatoria. */
type Props = BaseProps &
  (
    | { label: string; accessibilityLabel?: string }
    | { label?: undefined; icon: IconName; accessibilityLabel: string }
  );

/**
 * Botón con respuesta táctil inmediata.
 *
 * La escala corre en el hilo de UI con reanimated, no con Animated de
 * React Native, para que no se trabe cuando el hilo de JS está ocupado
 * guardando en SQLite justo después de responder.
 */
export function Button({
  label,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  full = false,
  icon,
  iconAlFinal = false,
  iconNode,
  sufijo,
  style,
  fondo,
  onPressIn,
  haptico = 'ligero',
}: Props) {
  const handlePress = () => {
    if (disabled || loading) return;
    if (haptico === 'medio') haptics.tapMedium();
    else haptics.tapLight();
    onPress();
  };

  const blocked = disabled || loading;
  const glifo =
    iconNode ?? (icon ? <Icon name={icon} size={size === 'sm' ? 'sm' : 'md'} color={textColor[variant]} /> : null);

  return (
    <Presionable
      // Al cambiar de variante con el botón ya en pantalla (Escuchar todos / Detener, Guardar / Guardada) el
      // contenido tomaba los colores de la nueva y el fondo se quedaba con los de la anterior: texto e ícono claros
      // sobre el relleno de otra variante, casi invisibles. Con la variante en la `key` el botón se monta de nuevo y las dos
      // cosas salen siempre de la misma.
      key={variant}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: blocked, busy: loading }}
      onPress={handlePress}
      onPressIn={onPressIn}
      disabled={blocked}
      style={[
        styles.base,
        sizes[size],
        variants[variant],
        full && styles.full,
        blocked && styles.blocked,
        style,
      ]}
    >
      {fondo}
      {loading ? (
        <ActivityIndicator color={textColor[variant]} size="small" />
      ) : (
        <View style={styles.row}>
          {!iconAlFinal ? glifo : null}
          {label ? (
            <Text
              style={[
                styles.label,
                { color: textColor[variant] },
                size === 'sm' && styles.labelSm,
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
          ) : null}
          {sufijo}
          {iconAlFinal ? glifo : null}
        </View>
      )}
    </Presionable>
  );
}

const textColor: Record<Variant, string> = {
  primary: color.onPrimario,
  dark: color.onContraste,
  secondary: color.text,
  ghost: color.accent,
  danger: color.onPrimario,
};

const variants: Record<Variant, ViewStyle> = {
  primary: { backgroundColor: color.primario },
  dark: { backgroundColor: color.contraste },
  secondary: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.border },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: acento.terracota },
};

const sizes: Record<Size, ViewStyle> = {
  sm: { minHeight: layout.tapMin, paddingHorizontal: space.lg },
  md: { minHeight: layout.boton, paddingHorizontal: space.lg },
  lg: { minHeight: layout.boton, paddingHorizontal: space.xl },
};

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  full: { alignSelf: 'stretch' },
  blocked: { opacity: 0.45 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: {
    fontSize: font.size.md,
    fontFamily: font.family.heading,
  },
  labelSm: { fontSize: font.size.nota },
});

