import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { alternarLista, ponerNegrita, type Edicion, type Seleccion } from '@/domain/notas';
import { Button, Input } from '@/shared/ui';
import { font, space } from '@/theme';

/** Alto mínimo del campo en blanco: unos ocho renglones. */
const ALTO_CAMPO = 192;

interface Props {
  valor: string;
  onCambio: (texto: string) => void;
  onVincular: () => void;
}

/** El texto de la nota con «Negrita», «Lista» y «Vincular». La negrita se ve como `**así**` mientras se escribe. */
export function CampoTexto({ valor, onCambio, onVincular }: Props) {
  const [seleccion, setSeleccion] = useState<Seleccion>({ start: 0, end: 0 });
  // Solo se le impone al campo justo después de un botón; el resto del tiempo el cursor es del teclado.
  const [forzada, setForzada] = useState<Seleccion | undefined>(undefined);

  const aplicar = (editar: (texto: string, s: Seleccion) => Edicion) => {
    const { texto, seleccion: nueva } = editar(valor, seleccion);
    onCambio(texto);
    setSeleccion(nueva);
    setForzada(nueva);
  };

  return (
    <View style={styles.caja}>
      <Input
        value={valor}
        onChangeText={onCambio}
        selection={forzada}
        onSelectionChange={(e) => {
          setSeleccion(e.nativeEvent.selection);
          setForzada(undefined);
        }}
        multiline
        scrollEnabled={false}
        textAlignVertical="top"
        placeholder="Escribe lo que quieras recordar"
        accessibilityLabel="Tu nota"
        sinMarco
        style={styles.campo}
      />
      <View style={styles.botones}>
        <Button label="Negrita" icon="bold" size="sm" variant="secondary" onPress={() => aplicar(ponerNegrita)} />
        <Button label="Lista" icon="list" size="sm" variant="secondary" onPress={() => aplicar(alternarLista)} />
        <Button label="Vincular" icon="link" size="sm" variant="secondary" onPress={onVincular} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: space.md },
  campo: { minHeight: ALTO_CAMPO, lineHeight: font.size.md * 1.5 },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
