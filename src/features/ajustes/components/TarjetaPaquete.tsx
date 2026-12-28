import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSinConexion } from '@/shared/hooks/useSinConexion';
import { usePaquete } from '@/shared/hooks/usePaquete';
import { useSinRetroceso } from '@/shared/hooks/useSinRetroceso';
import { pausarPaquete, type EstadoPaquete } from '@/services/paqueteCompleto';
import { sinEsperar } from '@/services/fallas';
import { Button, Card, Icon, ProgressBar } from '@/shared/ui';
import { enMb, textoMb } from '@/domain/tamano';
import { color, font, space } from '@/theme';

/** Para no decir que faltan 0 MB cuando todavía falta algo. */
const MB_MINIMO = 0.1;

function detalle({ fase, bytesFaltan, preparando }: EstadoPaquete, sinRed: boolean): string {
  const peso = `Faltan unos ${textoMb(Math.max(MB_MINIMO, enMb(bytesFaltan)))}.`;
  switch (fase) {
    case 'completo':
      return 'Todos los audios y las imágenes ya están en tu teléfono. Wero funciona sin internet.';
    case 'bajando':
      return `${preparando ? `Preparando archivos… (pack ${preparando.paquete} de ${preparando.de}). ` : ''}${peso} Puedes seguir usando la app; deja Wero abierto para que avance.`;
    case 'pausado':
      return `En pausa. ${peso}`;
    case 'esperando':
      return sinRed
        ? 'No hay conexión. Empieza sola en cuanto tengas internet.'
        : 'Esperando wifi, para no gastar tus datos. Lo cambias en Ajustes, «Descargar solo con wifi».';
    case 'fallo':
      return `No se pudo bajar todo. ${peso} Inténtalo en un momento.`;
    case 'quieto':
      return `Todos los audios y las imágenes, para usar Wero sin internet. ${peso}`;
  }
}

interface Props {
  /** «Descargar» o «Seguir»: antes pide el permiso de descargas si falta. */
  onDescargar: () => void;
}

/** «Todo Wero sin internet»: lo que pesa, cuánto va, y descargar, pausar o seguir. */
export function TarjetaPaquete({ onDescargar }: Props) {
  const paquete = usePaquete();
  const { fase, hechos, total } = paquete;
  const sinRed = useSinConexion();
  const barra = useSinRetroceso(hechos);
  if (total === 0 && fase !== 'esperando') return null;
  const enMarcha = fase === 'bajando' || fase === 'esperando';

  return (
    <Card style={styles.tarjeta}>
      <View style={styles.cabeza}>
        <Text style={styles.titulo}>Todo Wero sin internet</Text>
        {fase === 'completo' ? <Icon name="check" size="md" color={color.accent} /> : null}
      </View>
      <Text style={styles.texto} accessibilityLiveRegion="polite">{detalle(paquete, sinRed)}</Text>
      {fase === 'completo' ? null : (
        <>
          <ProgressBar value={barra} total={Math.max(1, total)} height={6} />
          <Text style={styles.cuenta}>{`${hechos.toLocaleString('es-MX')} de ${total.toLocaleString('es-MX')} archivos`}</Text>
          {enMarcha ? (
            <Button label="Pausar" icon="pause" variant="secondary" onPress={() => sinEsperar(pausarPaquete(), 'paquete:pausar')} full />
          ) : (
            <Button
              label={fase === 'quieto' && hechos === 0 ? 'Descargar todo' : fase === 'fallo' ? 'Volver a intentar' : 'Seguir descargando'}
              icon="arrow-down"
              onPress={onDescargar}
              full
            />
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  tarjeta: { gap: space.sm, marginBottom: space.md },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  titulo: { flexShrink: 1, fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  texto: { fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.textMuted },
  cuenta: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
});
