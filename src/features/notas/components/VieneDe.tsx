import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { nombreDeOrigen } from '@/domain/notas';
import { ICONO_ORIGEN } from '@/features/notas/components/iconoOrigen';
import { AudioButton, Button, Card, FichaIcono } from '@/shared/ui';
import { color, font, space } from '@/theme';
import type { OrigenNota, TipoOrigen } from '@/types/notas';

const VER: Readonly<Record<TipoOrigen, string>> = {
  frase: 'Ver la frase',
  clip: 'Escuchar en el clip',
  tema: 'Ver el tema',
  error: 'Ver el error',
};

interface Props {
  origen: OrigenNota;
  audio: string | null;
  /** Null si ya no se puede abrir. */
  onVer: (() => void) | null;
}

/** «Viene de»: la frase con su traducción, su audio si lo tiene y el botón para volver a donde estaba. */
export function VieneDe({ origen, audio, onVer }: Props) {
  return (
    <Card>
      <Text style={styles.rotulo}>Viene de</Text>
      <View style={styles.fila}>
        <FichaIcono {...ICONO_ORIGEN[origen.tipo]} />
        <View style={styles.textos}>
          <Text style={styles.frase}>{origen.en}</Text>
          <Text style={styles.detalle}>{origen.es ? `${origen.es} · ${nombreDeOrigen(origen)}` : nombreDeOrigen(origen)}</Text>
        </View>
      </View>
      {audio || onVer ? (
        <View style={styles.botones}>
          {audio ? <AudioButton path={audio} label="Escuchar" /> : null}
          {onVer ? <Button label={VER[origen.tipo]} variant="secondary" size="sm" onPress={onVer} style={styles.ver} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  rotulo: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, letterSpacing: 0.6, textTransform: 'uppercase', color: color.textMuted },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  textos: { flex: 1 },
  frase: { fontFamily: font.family.heading, fontSize: font.size.md, lineHeight: font.size.md * 1.3, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
  botones: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  ver: { flex: 1 },
});
