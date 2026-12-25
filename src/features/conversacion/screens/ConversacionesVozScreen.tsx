import React from 'react';
import { StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { itemsDeVoz } from '@/domain/historialVoz';
import { useAuthStore } from '@/estado/useAuthStore';
import { LoDicho } from '@/features/conversacion/components/Dicho';
import { leerHistorialVoz } from '@/services/historialVoz';
import { useCarga } from '@/shared/hooks/useCarga';
import { Carga, EmptyState, Header, Screen } from '@/shared/ui';

/** Todo lo platicado con Wero que sigue en este teléfono, con sus correcciones. */
export function ConversacionesVozScreen() {
  const nav = useNavigation();
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const carga = useCarga(async () => (usuarioId === null ? [] : itemsDeVoz(await leerHistorialVoz(usuarioId), null)), [usuarioId]);
  return (
    <Screen>
      <Header title="Tus conversaciones" onBack={() => nav.goBack()} />
      <Carga carga={carga} style={styles.lleno} vacio={<EmptyState icon="microphone" title="Todavía no has platicado con Wero" />}>
        {(items) => <LoDicho items={items} />}
      </Carga>
    </Screen>
  );
}

const styles = StyleSheet.create({ lleno: { flex: 1 } });
