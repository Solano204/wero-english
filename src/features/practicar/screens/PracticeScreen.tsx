import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { getFallosMigracion } from '@/data/cliente';
import { dayKey } from '@/domain/fechas';
import { AvisoApagados, Card, ErrorCarga, Screen } from '@/shared/ui';
import { GRUPOS, MODOS } from '@/shared/navegacion/modos';
import { acento, font, space } from '@/theme';
import { EncabezadoPracticar } from '@/features/practicar/components/EncabezadoPracticar';
import { RetoSemana } from '@/features/practicar/components/RetoSemana';
import { SeccionModos } from '@/features/practicar/components/SeccionModos';
import { usePracticar } from '@/features/practicar/hooks/usePracticar';

/** Practicar: todos los modos a la vista, por secciones, y el reto de la semana. La rutina de hoy vive en Inicio. */
export function PracticeScreen() {
  const { nav, scrollY, estiloFundido, usuarioId, carga, fuentesMeta, racha, apagadas, reto } = usePracticar();
  const primerFallo = getFallosMigracion()[0];

  return (
    <Screen scroll edges={['top']} scrollY={scrollY} alRefrescar={carga.refrescar}>
      <Animated.View style={[styles.contenido, estiloFundido]}>
        <EncabezadoPracticar racha={racha} onProgreso={() => nav.navigate('Progress')} />
        {primerFallo ? (
          <Card
            compacta
            onPress={() => nav.navigate('Diagnostics')}
            accessibilityLabel={`Error en migración v${primerFallo.version}. Toca para ver Diagnóstico.`}
          >
            <Text style={styles.fallo}>{`Falló migración de base v${primerFallo.version}: ${primerFallo.mensaje}`}</Text>
          </Card>
        ) : null}
        {carga.estado === 'error' ? <ErrorCarga onReintentar={carga.reintentar} /> : null}
        <AvisoApagados apagados={apagadas} onAjustes={() => nav.navigate('Settings')} />

        {GRUPOS.map((g) => (
          <SeccionModos
            key={g.id}
            grupo={g.id}
            titulo={g.titulo}
            fuentes={fuentesMeta}
            cargando={carga.estado === 'cargando' && carga.demora}
            onIr={(id) => MODOS[id].ir(nav)}
          />
        ))}

        {reto ? (
          <RetoSemana
            llevas={reto.llevas}
            meta={reto.meta}
            cumplido={reto.cumplido}
            desde={reto.desde}
            hoy={dayKey()}
            usuarioId={usuarioId}
            scrollY={scrollY}
          />
        ) : null}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  contenido: { gap: space.md },
  fallo: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: acento.terracota },
});
