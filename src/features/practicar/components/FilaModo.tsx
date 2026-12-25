import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, Presionable, type IconName } from '@/shared/ui';
import { color, font, layout, radius, space, tono, type Tono } from '@/theme';
import { MetaModo } from './MetaModo';
import { textoMeta, type Meta } from '@/features/practicar/logic/metadatos';

interface Props {
  titulo: string;
  /** Una línea con lo que hace el modo. */
  corta: string;
  icono: IconName;
  tinte?: Tono;
  /** Sin dato, el renglón queda limpio: no hay `Badge` vacío. */
  meta: Meta | null;
  onPress: () => void;
}

/**
 * Renglón de un modo, con las medidas de `Fila`: ficha con el ícono, nombre, una línea de descripción, el dato como
 * `Badge` DEBAJO de la descripción (en el flujo: nunca encima del texto ni del chevron) y el chevron. Sin foto de fondo:
 * el texto oscuro sobre una foto no tenía contraste garantizado. Va dentro de `ListaFilas`, que pone las líneas.
 */
export function FilaModo({ titulo, corta, icono, tinte = 'marca', meta, onPress }: Props) {
  const dato = textoMeta(meta);
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={dato ? `${titulo}. ${corta}. ${dato}` : `${titulo}. ${corta}`}
      style={styles.fila}
    >
      <View style={[styles.ficha, { backgroundColor: tono[tinte].fondo }]}>
        <Icon name={icono} size="md" color={tono[tinte].texto} />
      </View>
      <View style={styles.texto}>
        <Text style={styles.nombre}>{titulo}</Text>
        <Text style={styles.corta}>{corta}</Text>
        {meta ? (
          <View style={styles.meta}>
            <MetaModo meta={meta} />
          </View>
        ) : null}
      </View>
      <Icon name="chevron-right" size="sm" color={color.textFaint} />
    </Presionable>
  );
}

const styles = StyleSheet.create({
  fila: {
    minHeight: layout.filaModo,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  ficha: { width: layout.ficha, height: layout.ficha, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  texto: { flex: 1 },
  meta: { alignSelf: 'flex-start', marginTop: space.xs },
  nombre: { fontFamily: font.family.bodyStrong, fontSize: font.size.fila, color: color.text },
  corta: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
});
