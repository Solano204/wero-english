import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, ErrorCarga, FilaChips, Header, Screen } from '@/shared/ui';
import { ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { HuesoReduccion, TarjetaReduccion } from '@/features/sonidos/components/TarjetaReduccion';
import { color, font, space } from '@/theme';
import { useContracciones } from '@/features/sonidos/hooks/useContracciones';

const HUESOS = 4;

/** P-19, «Cómo suena de verdad»: las 75 reducciones del catálogo, por grupo. El ejercicio (Cázala) es otra pantalla. */
export function ContractionsScreen() {
  const { nav, content, grupos, activo, setActivo, carga, entries, cargando } = useContracciones();

  if (grupos.length === 0) {
    return (
      <Screen>
        <Header onBack={() => nav.goBack()} title="Cómo suena de verdad" />
        <EmptyState
          icon="warning"
          title="Falta el contenido"
          body="Esta sección requiere la descarga del paquete de contenido."
          actionLabel="Descargar ahora"
          onAction={() => nav.navigate('Downloads')}
        />
      </Screen>
    );
  }

  const grupo = grupos.find((g) => g.id === activo);

  return (
    <Screen scroll>
      <Header
        onBack={() => nav.goBack()}
        title="Cómo suena de verdad"
        subtitle={`${content.contracciones.total_reducciones} reducciones`}
      />

      <FilaChips opciones={grupos.map((g) => ({ id: g.id, label: g.nombre }))} valor={activo} onCambio={setActivo} />

      {grupo ? <Text style={styles.desc}>{grupo.descripcion}</Text> : null}

      {carga.estado === 'error' ? (
        <ErrorCarga onReintentar={carga.reintentar} />
      ) : cargando ? (
        carga.demora ? (
          <ProveedorEsqueleto etiqueta="Cargando las reducciones" style={styles.lista}>
            {Array.from({ length: HUESOS }, (_, i) => (
              <HuesoReduccion key={i} />
            ))}
          </ProveedorEsqueleto>
        ) : null
      ) : (
        <>
          {/* Sin fundido de entrada: arrancaba en opacidad 0 y, si no corría, la lista cargada no se veía. */}
          <View style={styles.lista}>
            {entries.map((e) => (
              <TarjetaReduccion key={e.id} entry={e} />
            ))}
          </View>
          <Button label="Probar con Cázala" onPress={() => nav.navigate('Cazala')} style={styles.cta} full />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  desc: {
    fontFamily: font.family.body,
    fontSize: font.size.fila,
    lineHeight: font.size.fila * 1.4,
    color: color.textMuted,
    marginTop: space.sm,
  },
  lista: { gap: space.md, marginTop: space.md },
  cta: { marginTop: space.xl },
});
