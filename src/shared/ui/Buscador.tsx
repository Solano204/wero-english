import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { color, font, layout, radius, space } from '@/theme';
import { Icon } from './Icon';
import { Presionable } from './Presionable';

interface Props {
  valor: string;
  onCambio: (texto: string) => void;
  /** Se ve cuando está vacío y es lo que dice el lector de pantalla. */
  pista: string;
}

/** El campo de buscar de una lista, con su botón para vaciarlo. */
export function Buscador({ valor, onCambio, pista }: Props) {
  return (
    <View style={styles.campo}>
      <Icon name="search" size="md" color={color.textFaint} />
      <TextInput
        value={valor}
        onChangeText={onCambio}
        placeholder={pista}
        accessibilityLabel={pista}
        placeholderTextColor={color.textFaint}
        selectionColor={color.accent}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={styles.texto}
      />
      {valor ? (
        <Presionable onPress={() => onCambio('')} accessibilityRole="button" accessibilityLabel="Borrar la búsqueda" style={styles.borrar}>
          <Icon name="close" size="sm" color={color.textMuted} />
        </Presionable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  campo: {
    minHeight: layout.tapMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.lg,
    borderRadius: radius.pill,
    backgroundColor: color.cardVidrio,
  },
  texto: { flex: 1, paddingVertical: space.sm, paddingRight: space.sm, fontFamily: font.family.body, fontSize: font.size.fila, color: color.text },
  borrar: { width: layout.tapMin, height: layout.tapMin, alignItems: 'center', justifyContent: 'center' },
});
