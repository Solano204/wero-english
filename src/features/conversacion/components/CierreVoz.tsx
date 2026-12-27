import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { TextoCierre } from '@/domain/conversacionVoz';
import { LetraWero } from '@/features/conversacion/components/InicioVoz';
import { Button, Icon, Presionable } from '@/shared/ui';
import { color, font, layout, radius, space } from '@/theme';

interface Props {
  texto: TextoCierre;
  onPlanes: () => void;
  /** Al otro modo, si su prueba gratis todavía tiene minutos. */
  onOtroModo?: () => void;
  /** Solo si la última conversación tiene algo que resumir. */
  onResumen?: () => void;
}

/**
 * Abajo de la conversación cuando ya no se puede hablar: por qué, los planes y el resumen. Con la equis se encoge a una
 * línea, para leer la conversación completa.
 */
export function CierreVoz({ texto, onPlanes, onOtroModo, onResumen }: Props) {
  const [abierta, setAbierta] = useState(true);
  if (!abierta) return <Linea texto={texto} onPlanes={onPlanes} />;
  return (
    <View style={styles.panel}>
      <View style={styles.fila}>
        <LetraWero lado={LETRA} />
        <View style={styles.textos}>
          <Text style={styles.titulo} accessibilityRole="header">
            {texto.titulo}
          </Text>
          <Text style={styles.cuerpo}>{texto.cuerpo}</Text>
        </View>
        <Presionable onPress={() => setAbierta(false)} accessibilityRole="button" accessibilityLabel="Cerrar el aviso" style={styles.equis}>
          <Icon name="close" size="md" color={color.textMuted} />
        </Presionable>
      </View>
      {texto.oferta ? (
        <View style={styles.oferta}>
          <Text style={styles.precio}>{texto.oferta.precio}</Text>
          <Text style={styles.cuerpo}>{texto.oferta.minutos}</Text>
        </View>
      ) : null}
      {texto.otroModo && onOtroModo ? <Button label={texto.otroModo} onPress={onOtroModo} full /> : null}
      {texto.oferta ? <Button label="Ver planes" variant={texto.otroModo ? 'secondary' : 'primary'} onPress={onPlanes} full /> : null}
      {onResumen ? <Button label="Ver mi resumen" variant={texto.oferta ? 'ghost' : 'secondary'} onPress={onResumen} full /> : null}
    </View>
  );
}

function Linea({ texto, onPlanes }: Pick<Props, 'texto' | 'onPlanes'>) {
  if (!texto.oferta) {
    return (
      <View style={styles.linea}>
        <Text style={styles.lineaTexto}>{texto.linea}</Text>
      </View>
    );
  }
  return (
    <Presionable onPress={onPlanes} accessibilityRole="button" accessibilityLabel={`${texto.linea}. Ver planes`} style={styles.linea}>
      <Text style={styles.lineaTexto}>{`${texto.linea} · `}</Text>
      <Text style={styles.lineaEnlace}>Ver planes</Text>
    </Presionable>
  );
}

const LETRA = 44;

const styles = StyleSheet.create({
  panel: { gap: space.md, padding: space.lg, marginTop: space.sm, borderRadius: radius.xl, backgroundColor: color.cardVidrio },
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  textos: { flex: 1, gap: space.xs },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  cuerpo: { fontFamily: font.family.body, fontSize: font.size.nota, lineHeight: font.size.nota * 1.45, color: color.textMuted },
  equis: { width: layout.tapMin, height: layout.tapMin, alignItems: 'center', justifyContent: 'center' },
  oferta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.bg,
  },
  precio: { fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  linea: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: layout.tapMin, marginTop: space.sm, borderRadius: radius.pill, backgroundColor: color.cardVidrio },
  lineaTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.textMuted },
  lineaEnlace: { fontFamily: font.family.bodyStrong, fontSize: font.size.nota, color: color.accentDeep },
});
