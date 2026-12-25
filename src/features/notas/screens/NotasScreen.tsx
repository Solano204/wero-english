import React from 'react';
import { EmptyState, Screen, TituloGrande } from '@/shared/ui';

/** Pestaña Notas. Por ahora solo su lugar en la barra: el módulo llega en la fase 4 del rediseño. */
export function NotasScreen() {
  return (
    <Screen edges={['top']}>
      <TituloGrande titulo="Mis notas" subtitulo="Frases, reglas, ideas: lo que quieras recordar" />
      <EmptyState icon="note" title="Todavía no hay notas" body="Muy pronto vas a poder guardar aquí tus apuntes, frases, reglas y clips." />
    </Screen>
  );
}
