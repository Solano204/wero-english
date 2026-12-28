import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { resumenMedios } from '@/data/repos/medios';
import { PAQUETE_ARCHIVOS, PAQUETE_MB } from '@/config/medios';
import { sinEsperar } from '@/services/fallas';
import { ahoraNo, tocaOfrecer } from '@/services/paqueteCompleto';
import { trasArranque } from '@/services/trasArranque';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { Button, Card } from '@/shared/ui';
import { color, font, space } from '@/theme';

/** Con menos de esto por bajar ya no vale la pena ofrecerlo: lo que falta baja solo al abrirse. */
const FALTA_MUCHO = 0.1;

interface Props {
  onVer: () => void;
}

/**
 * «Lleva Wero sin internet», en Inicio: la primera vez con internet, y otra vez a los 14 días de un «Ahora no» si
 * todavía falta mucho. Solo ofrece; la descarga se hace en Descargas.
 */
export function OfertaDescarga({ onVer }: Props) {
  const sinRed = useSinConexion();
  const [ofrecer, setOfrecer] = useState(false);

  useEffect(() => {
    let vivo = true;
    trasArranque(async () => {
      if (!(await tocaOfrecer())) return;
      const { archivos } = await resumenMedios();
      if (vivo) setOfrecer(PAQUETE_ARCHIVOS - archivos > PAQUETE_ARCHIVOS * FALTA_MUCHO);
    });
    return () => {
      vivo = false;
    };
  }, []);

  if (!ofrecer || sinRed) return null;
  const responder = (ver: boolean) => {
    setOfrecer(false);
    sinEsperar(ahoraNo(), 'paquete:oferta');
    if (ver) onVer();
  };
  return (
    <Card style={styles.tarjeta}>
      <Text style={styles.titulo}>Lleva Wero sin internet</Text>
      <Text style={styles.texto}>{`Descarga todos los audios y las imágenes (unos ${PAQUETE_MB} MB, con wifi) y practica donde sea. También puedes dejar que bajen solos conforme los usas.`}</Text>
      <View style={styles.botones}>
        <Button label="Ahora no" variant="ghost" onPress={() => responder(false)} />
        <Button label="Ver descarga" variant="secondary" onPress={() => responder(true)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: space.sm },
  titulo: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  texto: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.45, color: color.textMuted },
  botones: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm },
});
