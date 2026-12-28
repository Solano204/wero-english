import React from 'react';
import { conteo } from '@/domain/texto';
import { Button, Fila, ListaFilas } from '@/shared/ui';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { FilaLibre, Toggle } from './ControlesAjustes';
import { useCarga } from '@/shared/hooks/useCarga';
import type { useAjustes } from '@/features/ajustes/hooks/useAjustes';
import { resumenMedios } from '@/data/repos/medios';
import { vigente } from '@/services/cuenta/consentimiento';
import { borrarDescargados } from '@/services/borrarMedios';
import { sinEsperar } from '@/services/fallas';
import { useBorrado } from '@/features/ajustes/hooks/useBorrado';
import { AvanceBorrado } from './AvanceBorrado';

type Ajustes = ReturnType<typeof useAjustes>;

interface Props extends Pick<Ajustes, 's' | 'cambiar' | 'pedirConsentimiento'> {
  /** Pregunta antes de borrar; la pregunta la pinta la pantalla, fuera del scroll. */
  preguntarBorrar: (borrar: () => void) => void;
}

const BYTES_POR_MB = 1_048_576;

function enMb(bytes: number): string {
  const mb = bytes / BYTES_POR_MB;
  return mb < 0.1 && bytes > 0 ? 'menos de 0.1 MB' : `${mb.toFixed(1)} MB`;
}

/** Ajustes › Audio e imágenes: solo con wifi, cuánto ocupa lo bajado de internet, el permiso de descargar y el botón de borrarlo. */
export function SeccionMedios({ s, cambiar, pedirConsentimiento, preguntarBorrar }: Props) {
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

  const borrado = useBorrado(() => sinEsperar(carga.refrescar(), 'medios:resumen'));
  const borrar = () => sinEsperar(borrarDescargados(), 'medios:borrar');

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
            resumen.archivos > 0 && !borrado ? (
              <Button label="Borrar" variant="secondary" size="sm" onPress={() => preguntarBorrar(borrar)} accessibilityLabel="Borrar lo descargado" />
            ) : null
          }
        />
        {borrado ? (
          <FilaLibre>
            <AvanceBorrado {...borrado} />
          </FilaLibre>
        ) : null}
        {permitido ? null : (
          <FilaLibre>
            <Button label="Permitir descargas" variant="secondary" onPress={() => void permitir()} full />
          </FilaLibre>
        )}
      </ListaFilas>
    </>
  );
}
