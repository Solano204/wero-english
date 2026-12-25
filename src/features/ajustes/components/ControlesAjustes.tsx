import React, { type ReactNode } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Fila, Presionable } from '@/shared/ui';
import { color, font, layout, radius, space } from '@/theme';

/** Las filas de Ajustes: interruptor, contador, horas y contenido libre. Van dentro de `ListaFilas`. */

/** Contenido libre con el mismo margen que las demás filas. */
export function FilaLibre({ children }: { children: ReactNode }) {
  return <View style={styles.libre}>{children}</View>;
}

export function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Fila
      titulo={label}
      detalle={hint}
      prendido={value}
      onPress={() => onChange(!value)}
      derecha={
        // Se toca la fila entera, así que el interruptor solo muestra el estado.
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <Switch
            value={value}
            trackColor={{ false: color.borderStrong, true: color.primario }}
            thumbColor={color.onPrimario}
          />
        </View>
      }
    />
  );
}

export function Stepper({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <Fila
      titulo={label}
      derecha={
        <View style={styles.contador}>
          <BotonPaso signo="−" etiqueta={`Menos ${label.toLowerCase()}`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} />
          <Text style={styles.valor} accessibilityLiveRegion="polite">
            {value}
          </Text>
          <BotonPaso signo="+" etiqueta={`Más ${label.toLowerCase()}`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} />
        </View>
      }
    />
  );
}

/** El círculo mide 36 y lo que se toca, 48. */
function BotonPaso({ signo, etiqueta, disabled, onPress }: { signo: string; etiqueta: string; disabled: boolean; onPress: () => void }) {
  return (
    <Presionable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled }}
      style={[styles.toque, disabled && styles.apagado]}
    >
      <View style={styles.circulo}>
        <Text style={styles.signo}>{signo}</Text>
      </View>
    </Presionable>
  );
}

/**
 * Fila de hora con opciones fijas en vez de un selector de reloj.
 *
 * Un time picker nativo abre un modal por cada extremo de la ventana y
 * pide dos toques más. Con cinco horas comunes se resuelve el 95% de
 * los casos en un toque, y quien quiera algo raro puede vivir con la
 * hora más cercana.
 */
export function HoraFila({
  label,
  value,
  opciones,
  onChange,
}: {
  label: string;
  value: string;
  opciones: string[];
  onChange: (v: string) => void;
}) {
  return (
    <View style={[styles.libre, styles.hora]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.horaChips}>
        {opciones.map((h) => (
          <Presionable
            key={h}
            onPress={() => onChange(h)}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${h}`}
            accessibilityState={{ selected: value === h }}
            style={[styles.horaChip, value === h && styles.horaChipOn]}
          >
            <Text
              style={[styles.horaTexto, value === h && styles.horaTextoOn]}
            >
              {h}
            </Text>
          </Presionable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hora: { gap: space.sm },
  horaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  horaChip: {
    minHeight: layout.tapMin,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.cardVidrio,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
  },
  horaChipOn: { backgroundColor: color.accentSoft, borderColor: color.primario },
  horaTexto: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  horaTextoOn: { color: color.accent, fontFamily: font.family.bodyStrong },
  label: { fontFamily: font.family.bodyStrong, fontSize: font.size.fila, color: color.text },
  libre: { paddingVertical: space.md, paddingHorizontal: space.lg },
  contador: { flexDirection: 'row', alignItems: 'center', marginVertical: -space.sm, marginRight: -space.sm },
  toque: { width: layout.tapMin, height: layout.tapMin, alignItems: 'center', justifyContent: 'center' },
  apagado: { opacity: 0.45 },
  circulo: {
    width: layout.chip,
    height: layout.chip,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.cardVidrio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signo: { fontFamily: font.family.bodyStrong, fontSize: font.size.lg, lineHeight: font.size.lg * 1.3, color: color.text },
  valor: { minWidth: 28, textAlign: 'center', fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
});
