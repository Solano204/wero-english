import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/shared/ui/Avatar';
import { color, font, space } from '@/theme';
import type { User } from '@/types';

/** Quién está usando la app: la foto, el nombre y el correo de su cuenta de Google. */
export function Identidad({ user }: { user: User }) {
  return (
    <View style={styles.fila}>
      <Avatar nombre={user.nombre ?? 'Wero'} foto={user.foto} />
      <View style={styles.textos}>
        <Text style={styles.nombre}>{user.nombre ?? 'Tu cuenta de Google'}</Text>
        <Text style={styles.detalle}>Entraste con tu cuenta de Google</Text>
        {user.email ? <Text style={styles.detalle}>{user.email}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  textos: { flex: 1 },
  nombre: { fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  detalle: { fontFamily: font.family.body, fontSize: font.size.sm, lineHeight: font.size.sm * 1.4, color: color.textMuted },
});
