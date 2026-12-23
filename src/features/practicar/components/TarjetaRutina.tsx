import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/shared/ui';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import type { EstadoRutina } from '@/data/repos/rutina';
import { RUTINA_NO_DOMINADAS, RUTINA_REPASO, TOTAL_RUTINA } from '@/domain/rutina';
import { color, font, radius, space } from '@/theme';

interface Props {
  rutina: EstadoRutina | null;
  cargando: boolean;
  onEmpezar: () => void;
}

/**
 * «Tu rutina de hoy» como camino secundario, debajo de HOY: 10 frases al azar que cambian cada día. HOY es la única
 * tarjeta con botón primario; la rutina es otra forma de practicar, no otro «lo que te toca».
 */
export function TarjetaRutina({ rutina, cargando, onEmpezar }: Props) {
  if (cargando) {
    return (
      <ProveedorEsqueleto etiqueta="Cargando tu rutina de hoy" mostrarEtiqueta={false}>
        <Hueso height={44} radius={radius.md} />
      </ProveedorEsqueleto>
    );
  }

  if (!rutina || rutina.total === 0) return null;

  const hecha = rutina.hecha;

  return (
    <View style={styles.fila}>
      <View style={styles.textos}>
        <Text style={styles.titulo}>{hecha ? 'Rutina de hoy hecha' : 'O prueba tu rutina al azar'}</Text>
        <Text style={styles.descripcion}>
          {hecha
            ? 'Puedes repetirla si quieres.'
            : `${TOTAL_RUTINA} frases: ${RUTINA_NO_DOMINADAS} por dominar y ${RUTINA_REPASO} de repaso.`}
        </Text>
      </View>
      <Button label={hecha ? 'Repetir' : 'Hacer rutina'} icon={hecha ? 'repeat' : 'play'} variant="ghost" onPress={onEmpezar} />
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  textos: { flex: 1, gap: space.xs },
  titulo: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text },
  descripcion: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
});
