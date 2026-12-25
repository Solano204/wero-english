import React, { Fragment, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, layout, radius, space, type Tono } from '@/theme';
import { FichaIcono } from './FichaIcono';
import { Icon, type IconName } from './Icon';
import { Presionable } from './Presionable';

interface Props {
  titulo: string;
  detalle?: string;
  icono?: IconName;
  tinte?: Tono;
  /** Lo que va a la derecha. Por omisión, la flecha de «abre otra pantalla»; `null` la quita. */
  derecha?: ReactNode;
  /** Debajo del detalle: una etiqueta o una barra. */
  children?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** Toda la fila es un interruptor, prendido o apagado. */
  prendido?: boolean;
}

/** Un renglón de lista: ficha de ícono, título, detalle y flecha. Va dentro de `ListaFilas`. */
export function Fila({ titulo, detalle, icono, tinte, derecha, children, onPress, disabled = false, accessibilityLabel, prendido }: Props) {
  const flecha = onPress ? <Icon name="chevron-right" size="sm" color={color.textFaint} /> : null;
  const cuerpo = (
    <>
      {icono ? <FichaIcono icono={icono} tinte={tinte} /> : null}
      <View style={styles.textos}>
        <Text style={styles.titulo}>{titulo}</Text>
        {detalle ? <Text style={styles.detalle}>{detalle}</Text> : null}
        {children}
      </View>
      {derecha === undefined ? flecha : derecha}
    </>
  );
  if (!onPress) return <View style={styles.fila}>{cuerpo}</View>;
  return (
    <Presionable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={prendido === undefined ? 'button' : 'switch'}
      accessibilityLabel={accessibilityLabel ?? (detalle ? `${titulo}. ${detalle}` : titulo)}
      accessibilityState={{ disabled, checked: prendido }}
      style={[styles.fila, disabled && styles.apagada]}
    >
      {cuerpo}
    </Presionable>
  );
}

/** La tarjeta que junta varias filas, con una línea fina entre una y otra. */
export function ListaFilas({ children }: { children: ReactNode }) {
  const filas = [children].flat(Infinity).filter(Boolean) as ReactNode[];
  return (
    <View style={styles.lista}>
      {filas.map((hija, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={styles.linea} /> : null}
          {hija}
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { backgroundColor: color.cardVidrio, borderRadius: radius.lg, paddingVertical: space.xs, overflow: 'hidden' },
  linea: { height: 1, backgroundColor: color.surfaceAlt, marginHorizontal: space.lg },
  fila: { minHeight: layout.tapMin, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  apagada: { opacity: 0.45 },
  textos: { flex: 1 },
  titulo: { fontFamily: font.family.bodyStrong, fontSize: font.size.fila, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
});
