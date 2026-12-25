import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { color, font, layout, radius, space } from '@/theme';
import { Presionable } from './Presionable';

interface Props {
  label: string;
  activo?: boolean;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/** Un filtro o una opción corta: 36 dp a la vista, 48 al tacto. Activo va en tinta; los demás, blancos con borde. */
export function Chip({ label, activo = false, onPress, disabled = false, accessibilityLabel }: Props) {
  return (
    <Presionable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: activo, disabled }}
      style={[styles.toque, disabled && styles.apagado]}
    >
      <View style={[styles.chip, activo && styles.activo]}>
        <Text style={[styles.texto, activo && styles.textoActivo]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Presionable>
  );
}

interface PropsFila<T extends string> {
  opciones: readonly { id: T; label: string }[];
  valor: T;
  onCambio: (id: T) => void;
}

/** Los filtros de una lista en una fila que se desliza, uno activo a la vez. */
export function FilaChips<T extends string>({ opciones, valor, onCambio }: PropsFila<T>) {
  return (
    <FlatList
      horizontal
      data={opciones}
      keyExtractor={(o) => o.id}
      renderItem={({ item }) => <Chip label={item.label} activo={item.id === valor} onPress={() => onCambio(item.id)} />}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.pista}
      contentContainerStyle={styles.fila}
    />
  );
}

const styles = StyleSheet.create({
  toque: { minHeight: layout.tapMin, minWidth: layout.tapMin, justifyContent: 'center' },
  apagado: { opacity: 0.45 },
  chip: {
    minHeight: layout.chip,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.cardVidrio,
  },
  activo: { backgroundColor: color.contraste, borderColor: color.contraste },
  texto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text },
  textoActivo: { color: color.onContraste },
  // Sale hasta el borde de la pantalla: el último chip se corta ahí y se entiende que hay más.
  pista: { flexGrow: 0, marginHorizontal: -layout.screenPad },
  fila: { gap: space.sm, paddingHorizontal: layout.screenPad },
});
