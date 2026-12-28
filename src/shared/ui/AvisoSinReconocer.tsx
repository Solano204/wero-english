import React, { useEffect, useState } from 'react';
import { reconoceEnDispositivo } from '@/services/voz';
import { AvisoSinRed } from '@/shared/ui/AvisoSinRed';

/** Donde se habla al micrófono: sin red, y sin el inglés instalado en el teléfono, nadie puede revisar lo que se dijo. */
export function AvisoSinReconocer() {
  const [enTelefono, setEnTelefono] = useState(true);
  useEffect(() => {
    void reconoceEnDispositivo().then(setEnTelefono);
  }, []);
  return enTelefono ? null : <AvisoSinRed texto="No hay conexión y tu teléfono la necesita para revisar cómo lo dices. Puedes escuchar y repetir." />;
}
