import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/shared/ui';
import { color, font, radius, space } from '@/theme';

interface Props {
  /** La que se va a practicar. Vacía: plática libre. */
  palabra: string;
  /** Los minutos que quedan y de qué plan son, ya escritos. */
  minutos: string;
  plan: string;
  /** De 0 a 1: cuánto queda del total del plan. */
  queda: number;
  /** Sin internet el botón está apagado: no se invita a tocarlo. */
  sinRed: boolean;
  /** El botón de hablar. */
  children: ReactNode;
  /** Solo si hay conversaciones guardadas. */
  onVerConversaciones?: () => void;
}

/** Antes de la primera palabra: qué hace Wero, el botón y los minutos que quedan. */
export function InicioVoz({ palabra, minutos, plan, queda, sinRed, children, onVerConversaciones }: Props) {
  return (
    <View style={styles.todo}>
      <View style={styles.saludo}>
        <LetraWero lado={88} />
        <Text style={styles.titulo} accessibilityRole="header">
          {palabra ? `Practiquemos «${palabra}»` : 'Platica conmigo en inglés'}
        </Text>
        <Text style={styles.cuerpo}>
          {palabra ? 'Yo empiezo: te digo qué significa y te pido una oración con ella.' : 'Si te equivocas, te lo marco al momento y te explico por qué, en español.'}
        </Text>
        {onVerConversaciones ? <Button label="Ver mis conversaciones" variant="ghost" onPress={onVerConversaciones} /> : null}
      </View>
      <View style={styles.accion}>
        {children}
        <Text style={[styles.toca, sinRed && styles.tocaApagada]}>{sinRed ? 'Conéctate a internet para empezar' : 'Toca para empezar'}</Text>
      </View>
      <View style={styles.saldo}>
        <View style={styles.fila}>
          <Text style={styles.plan}>{plan}</Text>
          <Text style={styles.minutos}>{minutos}</Text>
        </View>
        <View style={styles.pista}>
          <View style={[styles.relleno, { width: `${Math.round(Math.min(1, Math.max(0, queda)) * 100)}%` }]} />
        </View>
      </View>
    </View>
  );
}

/** La W de Wero en su círculo. */
export function LetraWero({ lado }: { lado: 44 | 88 }) {
  return (
    <View style={[styles.letra, { width: lado, height: lado }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={[styles.w, lado === 88 && styles.wGrande]}>W</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  todo: { flex: 1, justifyContent: 'space-between', gap: space.lg, paddingTop: space.lg },
  saludo: { alignItems: 'center', gap: space.md },
  letra: { borderRadius: radius.pill, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' },
  w: { fontFamily: font.family.display, fontSize: font.size.lg, color: color.accent },
  wGrande: { fontSize: font.size.display },
  titulo: { textAlign: 'center', fontFamily: font.family.display, fontSize: font.size.xxl, letterSpacing: font.size.xxl * -0.015, color: color.text },
  cuerpo: { textAlign: 'center', maxWidth: 304, fontFamily: font.family.body, fontSize: font.size.md, lineHeight: font.size.md * 1.5, color: color.textMuted },
  accion: { alignItems: 'center', gap: space.md },
  toca: { fontFamily: font.family.bodyStrong, fontSize: font.size.md, color: color.text },
  tocaApagada: { color: color.textMuted },
  saldo: { gap: space.sm },
  fila: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  plan: { flexShrink: 1, fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  minutos: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.text },
  pista: { height: space.sm, borderRadius: radius.pill, backgroundColor: color.border, overflow: 'hidden' },
  relleno: { height: space.sm, borderRadius: radius.pill, backgroundColor: color.primario },
});
