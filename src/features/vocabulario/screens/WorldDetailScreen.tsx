import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AnuncioBanner, Carga, Header, Screen } from '@/shared/ui';
import { Hueso, HuesoTexto, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { TarjetaPack } from '@/features/vocabulario/components/TarjetaPack';
import { packIncluido } from '@/services/media';
import { color, radius, space } from '@/theme';
import { useDetalleMundo } from '@/features/vocabulario/hooks/useDetalleMundo';

const SIN_AVANCE = { total: 0, vistas: 0, dominadas: 0 };

/** P-04, los packs de un mundo. */
export function WorldDetailScreen() {
  const { nav, carga, mundo, packs } = useDetalleMundo();

  return (
    <Screen scroll banner={<AnuncioBanner />}>
      <Header onBack={() => nav.goBack()} title={mundo?.nombre ?? 'Mundo'} subtitle={mundo?.descripcion} />

      <Carga
        carga={carga}
        esqueleto={
          <ProveedorEsqueleto etiqueta="Cargando los packs" style={styles.lista}>
            {Array.from({ length: 4 }, (_, i) => (
              <View key={i} style={styles.hueso}>
                <Hueso width="55%" height={18} />
                <HuesoTexto lineas={1} anchos={['90%']} alto={13} />
                <Hueso width="100%" height={4} radius={2} />
                <Hueso width="40%" height={12} />
              </View>
            ))}
          </ProveedorEsqueleto>
        }
      >
        {(porPack) => (
          <View style={styles.lista}>
            {packs.map((p) => {
              const { vistas, dominadas, total } = porPack[p.id] ?? SIN_AVANCE;
              return (
                <TarjetaPack
                  key={p.id}
                  nombre={p.nombre}
                  descripcion={p.descripcion}
                  vistas={vistas}
                  dominadas={dominadas}
                  total={total || p.total_entradas}
                  incluido={packIncluido(p.id)}
                  onPress={() => nav.navigate('PackDetail', { packId: p.id })}
                />
              );
            })}
          </View>
        )}
      </Carga>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lista: { gap: space.md },
  hueso: { backgroundColor: color.cardVidrio, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
});
