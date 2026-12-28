import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { Button, EmptyState, Header, Screen } from '@/shared/ui';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { conteo } from '@/domain/texto';
import { LineasClip } from '@/features/clips/components/LineasClip';
import { ReproductorYoutube } from '@/features/clips/components/ReproductorYoutube';
import { VELOCIDAD_LENTA, useClip } from '@/features/clips/hooks/useClip';
import { color, font, layout, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

/** Un clip: el video arriba y sus líneas abajo, nunca encima. */
export function ClipScreen() {
  const nav = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParams, 'Clip'>>();
  const { conNota, clip, desde, linea, fuera, pedidoVolver, volverALaEscena, problema, alMensaje, reintentar, lento, orden, repetirLinea, alternarLento } = useClip(params.clipId, params.linea);
  const volver = () => nav.goBack();
  // Sin red el reproductor es un cuadro negro. Si el video ya corría, lo que alcanzó a cargar sigue.
  const sinRed = useSinConexion() && linea < 0;

  return (
    <Screen padded={false} style={styles.pantalla}>
      <View style={styles.encabezado}>
        <Header onBack={volver} title={clip?.titulo ?? 'Clip'} subtitle={clip ? [clip.pelicula, conteo(clip.lineas.length, 'línea')].filter(Boolean).join(' · ') : undefined} />
      </View>
      {!clip || problema === 'no_disponible' ? (
        <EmptyState
          icon="warning"
          title="Este clip no está disponible"
          body="YouTube no deja ver este video por ahora. Escoge otro de la lista."
          actionLabel="Volver a la lista"
          onAction={volver}
        />
      ) : sinRed ? (
        <EmptyState
          icon="warning"
          title="Este video necesita internet"
          body="No hay conexión. En cuanto vuelva, el video aparece aquí."
          actionLabel="Volver a la lista"
          onAction={volver}
        />
      ) : problema === 'sin_red' ? (
        <EmptyState
          icon="warning"
          title="No se pudo cargar el video"
          body="Revisa tu conexión a internet e intenta de nuevo."
          actionLabel="Reintentar"
          onAction={reintentar}
        />
      ) : (
        <>
          <ReproductorYoutube clip={clip} desde={desde} onMensaje={alMensaje} pedidoVolver={pedidoVolver} orden={orden} />
          {fuera ? (
            <View style={styles.fuera} accessibilityLiveRegion="polite">
              <Text style={styles.fueraTexto}>Esta parte del video ya no es de la escena: aquí no hay subtítulos.</Text>
              <Button label="Volver a la escena" icon="repeat" variant="secondary" onPress={volverALaEscena} />
            </View>
          ) : (
            <>
              <LineasClip clipId={clip.id} lineas={clip.lineas} activa={linea} conNota={conNota} />
              <View style={styles.pie}>
                <Button
                  label={`${VELOCIDAD_LENTA}×`}
                  variant={lento ? 'dark' : 'secondary'}
                  onPress={alternarLento}
                  accessibilityLabel={lento ? 'Volver a la velocidad normal' : 'Más lento'}
                />
                <View style={styles.crece}>
                  <Button label="Repetir esta línea" icon="repeat" onPress={repetirLinea} full />
                </View>
              </View>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pantalla: { paddingBottom: 0 },
  encabezado: { paddingHorizontal: layout.screenPad, paddingTop: space.md },
  pie: { flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.screenPad, paddingVertical: space.md, backgroundColor: color.cardVidrio },
  crece: { flex: 1 },
  fuera: { padding: layout.screenPad, gap: space.md, alignItems: 'center' },
  fueraTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted, textAlign: 'center' },
});
