import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Carga, Screen } from '@/shared/ui';
import { Buscador } from '@/shared/ui/Buscador';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { TituloGrande } from '@/shared/ui/TituloGrande';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { ResultadosBusqueda } from '@/features/vocabulario/components/ResultadosBusqueda';
import { ResumenDominadas } from '@/features/vocabulario/components/ResumenDominadas';
import { TarjetaMundo } from '@/features/vocabulario/components/TarjetaMundo';
import { DESCRIPCION_COMUNIDAD, MUNDO_COMUNIDAD, NOMBRE_COMUNIDAD, PACK_COMUNIDAD } from '@/domain/comunidad';
import { conteo } from '@/domain/texto';
import { color, radius, space } from '@/theme';
import { useExplorar } from '@/features/vocabulario/hooks/useExplorar';

const SIN_AVANCE = { total: 0, vistas: 0, dominadas: 0 };

/** P-03, los ocho mundos, con buscador encima. */
export function ExploreScreen() {
  const { nav, term, results, cargaMundos, buscar, abrir, mundos, buscando } = useExplorar();

  return (
    <Screen scroll>
      <View style={styles.lista}>
        <TituloGrande titulo="Vocabulario" subtitulo={`${conteo(mundos.length, 'mundo')} de frases reales, con audio`} />
        <Buscador valor={term} onCambio={buscar} pista="Busca una frase o su traducción" />

        {buscando ? (
          <ResultadosBusqueda frases={results} onAbrir={abrir} />
        ) : (
          <Carga
            carga={cargaMundos}
            esqueleto={
              <ProveedorEsqueleto etiqueta="Cargando los mundos" style={styles.lista}>
                {Array.from({ length: mundos.length || 4 }, (_, i) => (
                  <View key={i} style={styles.hueso}>
                    <Hueso width={56} height={56} radius={radius.md} />
                    <View style={styles.huesoTextos}>
                      <Hueso width="55%" height={16} />
                      <Hueso width="80%" height={12} />
                      <Hueso width="100%" height={4} radius={2} />
                    </View>
                  </View>
                ))}
              </ProveedorEsqueleto>
            }
          >
            {({ dominadas, porMundo, comunidad }) => (
              <View style={styles.lista}>
                <ResumenDominadas
                  dominadas={dominadas.dominadas}
                  total={dominadas.total}
                  onEstudiar={() => nav.navigate('Study')}
                />
                {comunidad.total > 0 ? (
                  <TarjetaMundo
                    mundo={MUNDO_COMUNIDAD}
                    nombre={NOMBRE_COMUNIDAD}
                    descripcion={DESCRIPCION_COMUNIDAD}
                    vistas={comunidad.vistas}
                    total={comunidad.total}
                    onPress={() => nav.navigate('PackDetail', { packId: PACK_COMUNIDAD })}
                  />
                ) : null}
                <SectionTitle title="Mundos" variante="etiqueta" />
                {mundos.map((m) => {
                  const { vistas, total } = porMundo[m.id] ?? SIN_AVANCE;
                  return (
                    <TarjetaMundo
                      key={m.id}
                      mundo={m.id}
                      nombre={m.nombre}
                      descripcion={m.descripcion}
                      vistas={vistas}
                      total={total}
                      onPress={() => nav.navigate('WorldDetail', { worldId: m.id })}
                    />
                  );
                })}
              </View>
            )}
          </Carga>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lista: { gap: space.md },
  hueso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.cardVidrio,
  },
  huesoTextos: { flex: 1, gap: space.sm },
});
