import React from 'react';
import { Confirmacion } from '@/shared/ui';

interface Props {
  visible: boolean;
  onSeguir: () => void;
  onSalir: () => void;
}

/** «¿Salir sin guardar?», del editor y de la hoja rápida. */
export function AvisoSinGuardar({ visible, onSeguir, onSalir }: Props) {
  return (
    <Confirmacion
      visible={visible}
      icono="edit"
      tinte="aviso"
      titulo="¿Salir sin guardar?"
      texto="Se pierde lo que escribiste en esta nota."
      principal={{ label: 'Seguir escribiendo', onPress: onSeguir }}
      secundaria={{ label: 'Salir sin guardar', onPress: onSalir }}
      onCerrar={onSeguir}
    />
  );
}
