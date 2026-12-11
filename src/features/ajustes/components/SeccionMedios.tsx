import React, { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { Button, Card } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { Toggle } from './ControlesAjustes';
import { useCarga } from '@/shared/hooks/useCarga';
import type { useAjustes } from '@/features/ajustes/hooks/useAjustes';
import { resumenMedios } from '@/data/repos/medios';
import { vigente } from '@/services/cuenta/consentimiento';
import { borrarDescargados } from '@/services/media';
import { color, font, space } from '@/theme';

type Ajustes = ReturnType<typeof useAjustes>;

const BYTES_POR_MB = 1_048_576;

function enMb(bytes: number): string {
  const mb = bytes / BYTES_POR_MB;
  return mb < 0.1 && bytes > 0 ? 'menos de 0.1 MB' : `${mb.toFixed(1)} MB`;
}

/** Ajustes › Audio e imágenes: solo con wifi, cuánto ocupa lo bajado de internet, el permiso de descargar y el botón de borrarlo. */
export function SeccionMedios({ s, cambiar, pedirConsentimiento }: Pick<Ajustes, 's' | 'cambiar' | 'pedirConsentimiento'>) {
  const [borrando, setBorrando] = useState(false);
  const carga = useCarga(async () => {
    const [resumen, permitido] = await Promise.all([resumenMedios(), vigente('descargas')]);
    return { resumen, permitido };
  }, []);
  const resumen = carga.datos?.resumen ?? { archivos: 0, bytes: 0 };
  const permitido = carga.datos?.permitido ?? false;

  const permitir = async () => {
    await pedirConsentimiento('descargas');
    await carga.refrescar();
  };

  const borrar = async () => {
    setBorrando(true);
    try {
      await borrarDescargados();
    } finally {
      setBorrando(false);
      await carga.refrescar();
    }
  };

  const confirmarBorrar = () =>
    Alert.alert(
      '¿Borrar lo descargado?',
      'Se borra el audio y las imágenes bajados de internet. Lo que viene con la app se queda, y lo demás se vuelve a bajar cuando lo abras.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Borrar', style: 'destructive', onPress: () => void borrar() },
      ]
    );

  return (
    <>
      <SectionTitle title="Audio e imágenes" variante="etiqueta" />
      <Card style={styles.card}>
        <Toggle
          label="Solo con wifi"
          hint="Con datos móviles no se baja nada: lo que falte se queda sin audio ni imagen hasta que haya wifi"
          value={s.soloWifi}
          onChange={(v) => void cambiar('soloWifi', v as never)}
        />
        <Text style={styles.label}>
          {resumen.archivos === 0 ? 'Nada descargado' : `${enMb(resumen.bytes)} descargados`}
        </Text>
        <Text style={styles.hint}>
          {resumen.archivos === 0
            ? 'Lo que no viene con la app se baja cuando lo abres y se guarda en este teléfono.'
            : `${resumen.archivos} archivos guardados en este teléfono.`}
        </Text>
        {permitido ? null : (
          <Button label="Permitir descargas" variant="secondary" onPress={() => void permitir()} full />
        )}
        {resumen.archivos > 0 ? (
          <Button
            label={borrando ? 'Borrando…' : 'Borrar lo descargado'}
            variant="secondary"
            onPress={confirmarBorrar}
            disabled={borrando}
            full
          />
        ) : null}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  label: { fontFamily: font.family.body, fontSize: font.size.md, color: color.text },
  hint: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted, marginTop: space.xs },
});
