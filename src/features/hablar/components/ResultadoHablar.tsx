import React from 'react';
import { StyleSheet, Text } from 'react-native';
import type { IntentoHablar } from '@/data/repos/hablar';
import { palabrasOidas, veredictoHablar } from '@/domain/hablar';
import { Card } from '@/shared/ui';
import { color, font } from '@/theme';

/** The result of the last attempt at this phrase: one verdict, and which words the phone did not make out. */
export function ResultadoHablar({ intento }: { intento: IntentoHablar }) {
  const v = veredictoHablar(intento);
  const palabras = intento.oido ? palabrasOidas(intento.oido, intento.frase) : [];
  const faltan = palabras.filter((p) => !p.bien).length;
  return (
    <Card compacta>
      <Text style={[styles.resultadoEstado, v.tono === 'claro' ? styles.ok : styles.revisar]}>{v.titulo}</Text>
      {palabras.length > 0 ? (
        <Text style={styles.palabras} accessibilityLanguage="en-US">
          {palabras.map(({ palabra, bien }, i) => (
            <Text key={i} style={bien ? styles.ok : styles.falta}>
              {i > 0 ? ' ' : ''}
              {palabra}
            </Text>
          ))}
        </Text>
      ) : null}
      {v.detalle ? <Text style={styles.oidoTexto}>{v.detalle}</Text> : null}
      {faltan > 0 ? <Text style={styles.oidoTexto}>Subrayado: lo que tu teléfono no entendió.</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  palabras: { fontFamily: font.family.heading, fontSize: font.size.xl, lineHeight: font.size.xl * 1.3 },
  falta: { color: color.wrong, textDecorationLine: 'underline' },
  resultadoEstado: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm },
  ok: { color: color.correct },
  revisar: { color: color.wrong },
  oidoTexto: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
});
