import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { conteo } from '@/domain/texto';
import { TOTAL_NIVELES } from '@/domain/resumenNiveles';
import { FichaIcono, Icon, Presionable, type IconName } from '@/shared/ui';
import { Hueso } from '@/shared/ui/esqueleto';
import { color, font, radius, space } from '@/theme';
import { textoMeta, type Meta } from '@/features/practicar/logic/metadatos';

/** Lo más que se junta en un juego: tres por nivel. */
const MAX_ESTRELLAS = TOTAL_NIVELES * 3;
const ALTO_DATO = 16;

interface Props {
  titulo: string;
  corta: string;
  icono: IconName;
  meta: Meta | null;
  /** Los datos tardan: va el hueso en el renglón del dato. */
  cargando: boolean;
  onPress: () => void;
}

/** Un juego de la rejilla: ícono arriba, nombre, una línea y abajo sus estrellas o su mejor puntaje. */
export function TarjetaJuego({ titulo, corta, icono, meta, cargando, onPress }: Props) {
  const estrellas = meta?.tipo === 'nivel' ? meta.estrellas : null;
  const dato = estrellas !== null ? `${estrellas} de ${MAX_ESTRELLAS}` : textoMeta(meta);
  const leido = estrellas !== null ? `${conteo(estrellas, 'estrella')} de ${MAX_ESTRELLAS}` : dato;
  return (
    <Presionable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={leido ? `${titulo}. ${corta}. ${leido}` : `${titulo}. ${corta}`}
      style={styles.tarjeta}
    >
      <FichaIcono icono={icono} />
      <View style={styles.textos}>
        <Text style={styles.titulo}>{titulo}</Text>
        <Text style={styles.corta}>{corta}</Text>
      </View>
      <View style={styles.dato}>
        {cargando ? <Hueso width="60%" height={ALTO_DATO} radius={radius.sm} /> : null}
        {estrellas !== null ? <Icon name="star-filled" size="sm" color={color.starBrillo} /> : null}
        {dato ? <Text style={styles.datoTexto}>{dato}</Text> : null}
      </View>
    </Presionable>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 152,
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.cardVidrio,
  },
  textos: { flexGrow: 1 },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  corta: { fontFamily: font.family.body, fontSize: font.size.xs, lineHeight: font.size.xs * 1.45, color: color.textMuted },
  dato: { minHeight: ALTO_DATO, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  datoTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.riskWarn },
});
