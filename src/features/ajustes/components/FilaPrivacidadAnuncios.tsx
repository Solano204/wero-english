import React, { useEffect, useState } from 'react';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { abrirOpcionesDePrivacidad, pideOpcionesDePrivacidad } from '@/services/admob';
import { sinEsperar } from '@/services/fallas';
import { Fila } from '@/shared/ui';

/** Solo sale donde la ley pide poder cambiar lo que se contestó sobre los anuncios (Europa y algunos estados de EE. UU.). */
export function FilaPrivacidadAnuncios() {
  const [hace, setHace] = useState(false);
  useEffect(() => {
    if (ANUNCIOS_ACTIVOS) sinEsperar(pideOpcionesDePrivacidad().then(setHace), 'ajustes:privacidad-anuncios');
  }, []);
  if (!hace) return null;
  return <Fila icono="shield" titulo="Privacidad de los anuncios" detalle="Cambia lo que contestaste" onPress={() => sinEsperar(abrirOpcionesDePrivacidad(), 'ajustes:privacidad-anuncios')} />;
}
