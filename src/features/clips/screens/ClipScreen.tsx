import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { EmptyState, Header, Screen } from '@/shared/ui';
import { LineasClip } from '@/features/clips/components/LineasClip';
import { ReproductorYoutube } from '@/features/clips/components/ReproductorYoutube';
import { useClip } from '@/features/clips/hooks/useClip';
import { layout, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

/** Un clip: el video arriba y sus líneas abajo, nunca encima. */
export function ClipScreen() {
  const nav = useNavigation();
  const { params } = useRoute<RouteProp<RootStackParams, 'Clip'>>();
  const { clip, linea, problema, alMensaje, reintentar } = useClip(params.clipId);
  const volver = () => nav.goBack();

  return (
    <Screen padded={false} style={styles.pantalla}>
      <View style={styles.encabezado}>
        <Header onBack={volver} title={clip?.titulo ?? 'Clip'} subtitle={clip?.pelicula} marca={false} />
      </View>
      {!clip || problema === 'no_disponible' ? (
        <EmptyState
          icon="warning"
          title="Este clip no está disponible"
          body="YouTube no deja ver este video por ahora. Escoge otro de la lista."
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
          <ReproductorYoutube clip={clip} onMensaje={alMensaje} />
          <LineasClip lineas={clip.lineas} activa={linea} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pantalla: { paddingBottom: 0 },
  encabezado: { paddingHorizontal: layout.screenPad, paddingTop: space.md },
});
