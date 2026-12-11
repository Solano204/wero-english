import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button, Card, Input } from '@/shared/ui';
import { useNotaTema, type EstadoNota } from '@/features/gramatica/hooks/useNotaTema';
import { color, font, space } from '@/theme';

/** Alto mínimo del campo: unas cinco líneas a la vista. */
const ALTO_CAMPO = 120;

const AVISO: Record<EstadoNota, string> = {
  cargando: '',
  pendiente: 'Guardando…',
  guardada: 'Guardada',
  error: 'No se pudo guardar. Sigue escribiendo y se vuelve a intentar.',
};

/**
 * «Mis notas» al final del tema, en vidrio. Sin nota, un botón para empezar; con nota, el texto y «Editar».
 * No hay botón de guardar: se guarda sola un segundo después de dejar de escribir.
 */
export function MisNotas({ temaId }: { temaId: string }) {
  const nota = useNotaTema(temaId);

  if (nota.estado === 'cargando') return null;

  if (nota.editando) {
    return (
      <Card style={styles.tarjeta}>
        <Input
          value={nota.texto}
          onChangeText={nota.escribir}
          onBlur={nota.terminar}
          multiline
          autoFocus
          textAlignVertical="top"
          placeholder="Lo que quieras recordar de este tema"
          accessibilityLabel="Mis notas de este tema"
          style={styles.campo}
        />
        <Text style={[styles.aviso, nota.estado === 'error' && styles.avisoError]} accessibilityLiveRegion="polite">
          {AVISO[nota.estado]}
        </Text>
      </Card>
    );
  }

  return (
    <Card style={styles.tarjeta}>
      {nota.hayNota ? (
        <Text style={styles.texto}>{nota.texto}</Text>
      ) : (
        <Text style={styles.vacio}>Escribe aquí tus ejemplos, dudas o trucos para este tema.</Text>
      )}
      {nota.estado === 'error' ? <Text style={[styles.aviso, styles.avisoError]}>{AVISO.error}</Text> : null}
      <Button
        label={nota.hayNota ? 'Editar' : 'Escribir una nota'}
        variant="secondary"
        onPress={nota.empezar}
        style={styles.boton}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: space.sm },
  campo: { minHeight: ALTO_CAMPO },
  texto: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.text,
    lineHeight: font.size.md * 1.6,
  },
  vacio: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  aviso: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint, minHeight: font.size.xs * 1.4 },
  avisoError: { color: color.wrong },
  boton: { alignSelf: 'flex-start' },
});
