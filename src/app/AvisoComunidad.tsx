import React, { useEffect, useSyncExternalStore } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { textoAviso } from '@/domain/comunidad';
import { avisoVisto, nuevasPorAvisar, suscribirComunidad } from '@/services/comunidad';
import { Desenfoque, FONDO_VIDRIO } from '@/shared/ui/Vidrio';
import { useMovimientoReducido } from '@/shared/hooks/useMovimientoReducido';
import { aparecerRapido, aparecerSubiendo, color, desaparecer, font, motionAviso, motionDuration, radius, shadow, space } from '@/theme';

/** «🎉 N frases nuevas de la comunidad»: sale arriba unos segundos cuando el paquete ya quedó completo, sin estorbar los toques. */
export function AvisoComunidad() {
  const insets = useSafeAreaInsets();
  const reducido = useMovimientoReducido();
  const nuevas = useSyncExternalStore(suscribirComunidad, nuevasPorAvisar);

  useEffect(() => {
    if (nuevas === 0) return undefined;
    const reloj = setTimeout(avisoVisto, motionAviso.duracion);
    return () => clearTimeout(reloj);
  }, [nuevas]);

  if (nuevas === 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      entering={reducido ? aparecerRapido() : aparecerSubiendo()}
      exiting={desaparecer(motionDuration.rapido)}
      style={[styles.aviso, { top: insets.top + space.sm }]}
    >
      <Desenfoque />
      <Text style={styles.texto} accessibilityLiveRegion="polite">
        {textoAviso(nuevas)}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  aviso: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.bordeVidrio,
    backgroundColor: FONDO_VIDRIO,
    overflow: 'hidden',
    ...shadow.raised,
  },
  texto: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, textAlign: 'center', color: color.text },
});
