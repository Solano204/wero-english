import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button, Input } from '@/shared/ui';
import type { useEfectoResultado } from '@/shared/hooks/useEfectoResultado';
import { font, space } from '@/theme';

interface Props {
  typed: string;
  setTyped: (texto: string) => void;
  locked: boolean;
  acierto: boolean;
  /** Dictado pide lo que se oyó; Escribir, la frase. */
  dictado: boolean;
  usedHint: boolean;
  /** El efecto de acierto o fallo del bloque (useEfectoResultado). */
  estiloBloque: ReturnType<typeof useEfectoResultado>['estilo'];
  onPista: () => void;
  onRevisar: () => void;
}

/** La zona de escribir de Dictado y Escribir: el campo, «Pista» y «Revisar». */
export function ZonaEscribir({ typed, setTyped, locked, acierto, dictado, usedHint, estiloBloque, onPista, onRevisar }: Props) {
  return (
    <Animated.View style={[styles.zona, styles.typeArea, estiloBloque]}>
      <Input
        style={styles.input}
        tono={locked ? (acierto ? 'correcto' : 'incorrecto') : null}
        value={typed}
        onChangeText={setTyped}
        editable={!locked}
        placeholder={
          dictado ? 'Escribe lo que oíste' : 'Escríbelo aquí'
        }
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={onRevisar}
        returnKeyType="done"
        accessibilityLabel="Tu respuesta en inglés"
      />
      {!locked ? (
        <View style={styles.typeActions}>
          <Button
            label={usedHint ? 'Pista usada' : 'Pista'}
            variant="ghost"
            onPress={onPista}
            disabled={usedHint}
          />
          <Button
            label="Revisar"
            onPress={onRevisar}
            disabled={typed.trim().length === 0}
            style={styles.grow}
          />
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  zona: { flexGrow: 0, flexShrink: 1, minHeight: 120 },
  typeArea: { gap: space.md, flexShrink: 0 },
  input: { minHeight: 58, fontSize: font.size.lg },
  typeActions: { flexDirection: 'row', gap: space.sm },
  grow: { flex: 1 },
});
