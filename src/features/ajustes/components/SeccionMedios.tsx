import React, { useState } from 'react';
import { Alert } from 'react-native';
import { conteo } from '@/domain/texto';
import { Button, Fila, ListaFilas } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { FilaLibre, Toggle } from './ControlesAjustes';
import { useCarga } from '@/shared/hooks/useCarga';
import type { useAjustes } from '@/features/ajustes/hooks/useAjustes';
import { resumenMedios } from '@/data/repos/medios';
import { vigente } from '@/services/cuenta/consentimiento';
import { borrarDescargados } from '@/services/media';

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
      <ListaFilas>
        <Toggle
          label="Descargar solo con wifi"
          hint="Con datos móviles, lo que falte queda sin audio ni imagen hasta que haya wifi"
          value={s.soloWifi}
          onChange={(v) => void cambiar('soloWifi', v as never)}
        />
        <Fila
          titulo="Guardado en este teléfono"
          detalle={resumen.archivos === 0 ? 'Nada todavía. Lo que no viene con la app se baja cuando lo abres.' : `${conteo(resumen.archivos, 'archivo')} · ${enMb(resumen.bytes)}`}
          derecha={
            resumen.archivos > 0 ? (
              <Button label={borrando ? 'Borrando…' : 'Borrar'} variant="secondary" size="sm" onPress={confirmarBorrar} disabled={borrando} accessibilityLabel="Borrar lo descargado" />
            ) : null
          }
        />
        {permitido ? null : (
          <FilaLibre>
            <Button label="Permitir descargas" variant="secondary" onPress={() => void permitir()} full />
          </FilaLibre>
        )}
      </ListaFilas>
    </>
  );
}
