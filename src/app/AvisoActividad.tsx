import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { vigente } from '@/services/cuenta/consentimiento';
import { registrarFalla } from '@/services/fallas';
import { alFaltarAudio } from '@/services/faltaAudio';
import { descargarTodo } from '@/services/paqueteCompleto';
import { navigate, navigationRef } from '@/shared/navegacion/navigationRef';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { Button } from '@/shared/ui/Button';
import { Hoja } from '@/shared/ui/Hoja';
import { color, font, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

/** Las pantallas donde se practica con audio: solo ahí se avisa al entrar. */
const ACTIVIDADES: ReadonlySet<string> = new Set<keyof RootStackParams>([
  'Study', 'Aventura', 'Cazala', 'EarMode', 'Pronunciation', 'MinimalPairs', 'Contractions', 'GramaticaTema',
  'PhrasalVerbo', 'Shadowing', 'VozAlta', 'Colmena', 'Pares', 'Caida', 'Dulces', 'Azar', 'ErrorDetail',
]);

type Paso = 'pregunta' | 'anotado';

/**
 * «Para escuchar esta actividad necesitas descargar sus audios», al entrar sin internet a una actividad cuyos audios no
 * están en el teléfono. Una vez por actividad y por sesión. Se entera porque la pantalla pregunta por un audio que no
 * está (`alFaltarAudio`), así que nunca sale si lo que se va a oír ya está descargado.
 */
export function AvisoActividad() {
  const insets = useSafeAreaInsets();
  const sinRed = useSinConexion();
  const avisadas = useRef(new Set<string>());
  const [actividad, setActividad] = useState<string | null>(null);
  const [paso, setPaso] = useState<Paso>('pregunta');

  useEffect(
    () =>
      alFaltarAudio(() => {
        const ruta = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
        if (!ruta || !ACTIVIDADES.has(ruta) || avisadas.current.has(ruta)) return;
        avisadas.current.add(ruta);
        setPaso('pregunta');
        setActividad(ruta);
      }),
    []
  );

  // Al salir de la actividad (el botón atrás) la hoja se va con ella.
  useEffect(() => {
    const quitar = navigationRef.addListener('state', () => {
      const ruta = navigationRef.getCurrentRoute()?.name;
      setActividad((abierta) => (abierta === ruta ? abierta : null));
    });
    return () => quitar();
  }, []);

  const cerrar = () => setActividad(null);

  const descargarDespues = async () => {
    try {
      // Sin el sí a las descargas, la pantalla Descargas lo pide con su hoja.
      if (!(await vigente('descargas'))) {
        cerrar();
        navigate('Downloads', { descargar: true });
        return;
      }
      setPaso('anotado');
      await descargarTodo();
    } catch (e) {
      void registrarFalla(e, 'aviso-actividad');
    }
  };

  const visible = actividad !== null && (sinRed || paso === 'anotado');
  return (
    <Hoja visible={visible} filo={[color.border, color.surface]} velo="bloquea" estiloCuerpo={[styles.cuerpo, { paddingBottom: insets.bottom + space.lg }]}>
      <Text style={styles.titulo}>{paso === 'pregunta' ? 'Estás sin conexión' : 'Listo, quedó anotado'}</Text>
      <Text style={styles.texto}>
        {paso === 'pregunta'
          ? 'Para escuchar esta actividad necesitas descargar sus audios. Sin conexión puedes seguir con la voz del teléfono.'
          : 'En cuanto haya internet, Wero descarga los audios y las imágenes. Mientras, sigues con la voz del teléfono.'}
      </Text>
      <View style={styles.botones}>
        <Button label={paso === 'pregunta' ? 'Seguir con voz del teléfono' : 'Seguir'} onPress={cerrar} full />
        {paso === 'pregunta' ? (
          <Button label="Descargar cuando tenga internet" variant="secondary" onPress={() => void descargarDespues()} full />
        ) : null}
      </View>
    </Hoja>
  );
}

const styles = StyleSheet.create({
  cuerpo: { gap: space.md, padding: space.lg, backgroundColor: color.surface },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.xl, color: color.text },
  texto: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.text },
  botones: { gap: space.sm },
});
