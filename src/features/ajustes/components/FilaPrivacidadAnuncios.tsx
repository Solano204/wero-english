import React, { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { abrirOpcionesDePrivacidad, pideOpcionesDePrivacidad } from '@/services/admob';
import { hayAnuncios, suscribirse } from '@/services/anuncios';
import { sinEsperar } from '@/services/fallas';
import { Fila } from '@/shared/ui';
import type { RootStackParams } from '@/types/rutas';

/**
 * Lo de los anuncios en Ajustes. «Quitar anuncios» sale mientras hay anuncios y lleva a Planes (sin banner ni tarjeta
 * nativa no tenía otro lugar). La fila de privacidad solo sale donde la ley pide poder cambiar lo que se contestó
 * (Europa y algunos estados de EE. UU.).
 */
export function FilaPrivacidadAnuncios() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const [hace, setHace] = useState(false);
  const [conAnuncios, setConAnuncios] = useState(() => hayAnuncios());
  useEffect(() => {
    if (ANUNCIOS_ACTIVOS) sinEsperar(pideOpcionesDePrivacidad().then(setHace), 'ajustes:privacidad-anuncios');
  }, []);
  useEffect(() => suscribirse(() => setConAnuncios(hayAnuncios())), []);
  return (
    <>
      {conAnuncios ? <Fila icono="star" titulo="Quitar anuncios" detalle="Con un plan no ves ninguno" onPress={() => nav.navigate('Planes')} /> : null}
      {hace ? (
        <Fila
          icono="shield"
          titulo="Privacidad de los anuncios"
          detalle="Cambia lo que contestaste · No vender ni compartir mis datos"
          onPress={() => sinEsperar(abrirOpcionesDePrivacidad(), 'ajustes:privacidad-anuncios')}
        />
      ) : null}
    </>
  );
}
