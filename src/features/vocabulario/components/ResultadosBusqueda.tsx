import React from 'react';
import { View } from 'react-native';
import { EmptyState } from '@/shared/ui';
import { ListaFilas } from '@/shared/ui/Fila';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { EntryRow } from '@/features/vocabulario/components/EntryRow';
import type { Entry } from '@/types';

/** Lo que encontró el buscador de Vocabulario: 30 frases como mucho (el tope de `useExplorar`). */
export function ResultadosBusqueda({ frases, onAbrir }: { frases: Entry[]; onAbrir: (e: Entry) => void }) {
  return (
    <View>
      <SectionTitle title="Resultados" count={frases.length} variante="etiqueta" />
      {frases.length === 0 ? (
        <EmptyState icon="search" title="Sin resultados" body="Nada con esas palabras. Prueba con otra frase o traducción." />
      ) : (
        <ListaFilas>
          {frases.map((e, i) => (
            <EntryRow key={e.id} entry={e} index={i} onPress={onAbrir} />
          ))}
        </ListaFilas>
      )}
    </View>
  );
}
