import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NOMBRE_NIVEL } from '@/domain/cola';
import { Icon, ListaFilas, Presionable } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { FilaLibre, Stepper, Toggle } from './ControlesAjustes';
import type { useAjustes } from '@/features/ajustes/hooks/useAjustes';
import { color, font, layout, radius, space } from '@/theme';
import type { Nivel } from '@/types';

type Ajustes = ReturnType<typeof useAjustes>;

const NIVELES: Nivel[] = [1, 2, 3];

/** Ajustes › Sesión de estudio: cuántas frases, cuántas nuevas y qué niveles salen. */
export function SeccionSesion({ s, cambiar, alternarNivel }: Pick<Ajustes, 's' | 'cambiar' | 'alternarNivel'>) {
  return (
    <>
      <SectionTitle title="Sesión de estudio" variante="etiqueta" />
      <ListaFilas>
        <Stepper label="Frases por sesión" value={s.metaDiaria} min={5} max={60} step={5} onChange={(v) => void cambiar('metaDiaria', v as never)} />
        <Stepper label="Nuevas por día" value={s.nuevasPorDia} min={0} max={30} step={1} onChange={(v) => void cambiar('nuevasPorDia', v as never)} />
        <FilaLibre>
          <Text style={styles.titulo}>Dificultad</Text>
          <Text style={styles.detalle}>Elige qué niveles salen en tus sesiones</Text>
          <View style={styles.niveles}>
            {NIVELES.map((n) => {
              const on = s.niveles.includes(n);
              return (
                <Presionable
                  key={n}
                  onPress={() => alternarNivel(n)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={NOMBRE_NIVEL[n]}
                  accessibilityState={{ checked: on }}
                  style={[styles.nivel, on && styles.nivelOn]}
                >
                  {on ? <Icon name="check" size="sm" color={color.accent} /> : null}
                  <Text style={[styles.nivelTexto, on && styles.nivelTextoOn]}>{NOMBRE_NIVEL[n]}</Text>
                </Presionable>
              );
            })}
          </View>
        </FilaLibre>
      </ListaFilas>
    </>
  );
}

/** Ajustes › Sonido y vibración. */
export function SeccionSonido({ s, cambiar }: Pick<Ajustes, 's' | 'cambiar'>) {
  return (
    <>
      <SectionTitle title="Sonido y vibración" variante="etiqueta" />
      <ListaFilas>
        <Toggle label="Audio automático" hint="La frase suena al aparecer" value={s.autoAudio} onChange={(v) => void cambiar('autoAudio', v as never)} />
        <Toggle label="Vibración" value={s.haptics} onChange={(v) => void cambiar('haptics', v as never)} />
        <Toggle label="Efectos de sonido" hint="Acierto, fallo y juegos" value={s.sonidosFeedback} onChange={(v) => void cambiar('sonidosFeedback', v as never)} />
        <Toggle label="Contador de seguidas" hint="Cuántas llevas bien seguidas en la sesión" value={s.mostrarSeguidas} onChange={(v) => void cambiar('mostrarSeguidas', v as never)} />
      </ListaFilas>
    </>
  );
}

const styles = StyleSheet.create({
  titulo: { fontFamily: font.family.bodyStrong, fontSize: font.size.fila, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  niveles: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  nivel: {
    flex: 1,
    minHeight: layout.tapMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: color.border,
    backgroundColor: color.cardVidrio,
  },
  nivelOn: { backgroundColor: color.accentSoft, borderColor: color.primario },
  nivelTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.textMuted },
  nivelTextoOn: { color: color.accent },
});
