import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, BackHandler, Keyboard, StyleSheet, Text } from 'react-native';
import { color, filoLuz, font, space, type Tono } from '@/theme';
import { Button } from './Button';
import { FichaIcono } from './FichaIcono';
import { Hoja } from './Hoja';
import type { IconName } from './Icon';

interface Accion {
  label: string;
  onPress: () => void;
  /** En rojo: lo que hace no se puede deshacer. */
  peligro?: boolean;
}

interface Props {
  visible: boolean;
  icono: IconName;
  tinte: Tono;
  titulo: string;
  texto: string;
  /** El botón sólido, arriba. */
  principal: Accion;
  secundaria?: Accion;
  /** El botón atrás del teléfono: cierra sin hacer nada. */
  onCerrar: () => void;
}

/** Una pregunta al centro de la pantalla, con el diseño de la app en vez del diálogo del sistema. Va al final de la pantalla, fuera del scroll. */
export function Confirmacion({ visible, icono, tinte, titulo, texto, principal, secundaria, onCerrar }: Props) {
  const encabezado = useRef<Text>(null);

  useEffect(() => {
    if (!visible) return;
    Keyboard.dismiss();
    if (encabezado.current) AccessibilityInfo.sendAccessibilityEvent(encabezado.current, 'focus');
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onCerrar();
      return true;
    });
    return () => sub.remove();
  }, [visible, onCerrar]);

  // Al cerrarse se quita del todo: que desaparezca no depende de que termine una animación.
  if (!visible) return null;
  return (
    <Hoja visible posicion="centro" velo="bloquea" filo={filoLuz} estiloCuerpo={styles.cuerpo}>
      <FichaIcono icono={icono} tinte={tinte} tamano="lg" />
      <Text ref={encabezado} style={styles.titulo} accessibilityRole="header">
        {titulo}
      </Text>
      <Text style={styles.texto}>{texto}</Text>
      <Button label={principal.label} variant={principal.peligro ? 'danger' : 'primary'} size="lg" full onPress={principal.onPress} />
      {secundaria ? <Button label={secundaria.label} variant="secondary" size="lg" full onPress={secundaria.onPress} /> : null}
    </Hoja>
  );
}

const styles = StyleSheet.create({
  cuerpo: { alignItems: 'center', gap: space.md, padding: space.xl, backgroundColor: color.surface },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.xl, lineHeight: font.size.xl * 1.25, color: color.text, textAlign: 'center' },
  texto: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.45, color: color.textMuted, textAlign: 'center', marginBottom: space.sm },
});
