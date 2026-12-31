import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { conteo } from '@/domain/texto';
import type { DatosInicio } from '@/features/inicio/hooks/useInicio';
import { AvanceSesion, Button, Card, FichaIcono } from '@/shared/ui';
import { color, font, space } from '@/theme';

interface Props {
  datos: DatosInicio;
  onEstudiar: (modo?: 'nuevas') => void;
  onAlAzar: () => void;
}

/** Lo que trae la próxima sesión: no es la meta del día, que va aparte junto a su barra. */
function detalle({ repasos, nuevas }: DatosInicio): string {
  const partes = [
    repasos > 0 ? conteo(repasos, 'repaso') : null,
    nuevas > 0 ? conteo(nuevas, 'frase nueva', 'frases nuevas') : null,
  ].filter(Boolean);
  return partes.length > 0 ? `En esta sesión: ${partes.join(' y ')}` : 'Ya no te toca nada por hoy';
}

/** «Tu rutina de hoy»: lo que trae la próxima sesión, el avance contra la meta y el botón que la abre. */
export function RutinaHoy({ datos, onEstudiar, onAlAzar }: Props) {
  const hechas = Math.min(datos.hechas, datos.meta);
  const nadaPorHoy = datos.repasos + datos.nuevas === 0;
  // Sin nada pendiente, la sesión extra es solo de nuevas (si quedan); con el catálogo visto, Estudiar enseña su final.
  const soloNuevas = nadaPorHoy && datos.nuevasCatalogo > 0;
  const seguir = datos.hechas > 0 ? 'Seguir con mi rutina' : 'Empezar mi rutina';
  const etiqueta = soloNuevas ? 'Aprender frases nuevas' : nadaPorHoy ? 'Ver mi día' : seguir;

  return (
    <Card style={styles.tarjeta}>
      <View style={styles.arriba}>
        <FichaIcono icono="cards" />
        <View style={styles.textos}>
          <Text style={styles.titulo} accessibilityRole="header">
            Tu rutina de hoy
          </Text>
          <Text style={styles.detalle}>{detalle(datos)}</Text>
        </View>
      </View>
      <View style={styles.meta}>
        <View style={styles.metaFila}>
          <Text style={styles.detalle}>Tu meta de hoy</Text>
          <Text style={styles.avance}>{`${hechas} de ${datos.meta} respuestas`}</Text>
        </View>
        <AvanceSesion hechos={hechas} total={datos.meta} />
      </View>
      <View>
        <Button label={etiqueta} onPress={() => onEstudiar(soloNuevas ? 'nuevas' : undefined)} full />
        <Button label="o haz una rutina al azar de 10 frases" variant="ghost" size="sm" onPress={onAlAzar} full />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tarjeta: { borderWidth: 2, borderColor: color.primario, gap: space.sm, paddingTop: space.md, paddingBottom: 0 },
  arriba: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  textos: { flex: 1 },
  meta: { gap: space.sm },
  metaFila: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  avance: { fontFamily: font.family.heading, fontSize: font.size.sm, color: color.accent },
});
