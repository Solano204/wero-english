import React from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { EditorNota } from '@/features/notas/components/EditorNota';
import { useNotaGuardada } from '@/features/notas/hooks/useNotaGuardada';
import { Carga, EmptyState, Header, Screen } from '@/shared/ui';
import type { RootStackParams } from '@/types/rutas';

/** Una nota en blanco, o una de antes con todo lo que se le puede cambiar. */
export function NotaEditarScreen() {
  const { params } = useRoute<RouteProp<RootStackParams, 'NotaEditar'>>();
  return params ? <EditarGuardada id={params.id} /> : <EditorNota />;
}

function EditarGuardada({ id }: { id: number }) {
  const nav = useNavigation();
  const carga = useNotaGuardada(id);
  if (carga.datos) return <EditorNota nota={carga.datos} />;
  return (
    <Screen>
      <Header onBack={() => nav.goBack()} title="Editar nota" />
      <Carga carga={carga} vacio={<EmptyState icon="note" title="Esta nota ya no está." />}>
        {() => null}
      </Carga>
    </Screen>
  );
}
