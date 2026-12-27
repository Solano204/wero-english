import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AnuncioBanner, Buscador, EmptyState, Header, Screen } from '@/shared/ui';
import { AvanceTemas } from '@/features/gramatica/components/AvanceTemas';
import { BloqueGramatica } from '@/features/gramatica/components/BloqueGramatica';
import { RenglonTema } from '@/features/gramatica/components/RenglonTema';
import { conteo } from '@/domain/texto';
import { MUROS_ACTIVOS } from '@/config/anuncios';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { color, font, space, aparecerSubiendo, escalon } from '@/theme';
import { useGramatica } from '@/features/gramatica/hooks/useGramatica';

/**
 * Gramática, el índice.
 *
 * Diez bloques, ciento veintiún temas. Se entra por bloque y no por lista
 * plana: tantas filas seguidas no se leen, se abandonan. Cada bloque es una
 * tarjeta como las de Practicar y sus temas son renglones dentro de ella.
 *
 * Cada tema dice en su campo `gratis` si está abierto. El resto pide un
 * anuncio, una vez, y queda abierto para siempre (solo con
 * MUROS_ACTIVOS). El campo es del tema, no de su posición: reordenar
 * un bloque no cambia qué es gratis.
 */

export function GramaticaScreen() {
  const { nav, reducido, gramatica, clavesVistas, conNota, vistos, totalVistos, esperando, consulta, setConsulta, buscando, abierto, setAbierto, niveles, bloques, abrirTema } = useGramatica();

  return (
    <Screen scroll banner={<AnuncioBanner />}>
      <Header title="Gramática" subtitle={conteo(gramatica.temas.length, 'tema')} onBack={() => nav.goBack()} />

      <View style={styles.tope}>
        <Buscador valor={consulta} onCambio={setConsulta} pista="Busca un tema, por ejemplo “should”" />
        <Text style={styles.intro}>Explicada desde el español: qué es, cuándo va y en qué te vas a equivocar.</Text>
        <AvanceTemas vistos={totalVistos} esperando={esperando} total={gramatica.temas.length} niveles={niveles} />
      </View>

      <View style={styles.bloques}>
        {bloques.map((b, i) => {
          const { clave } = b;
          return (
            <Animated.View key={clave} entering={reducido ? undefined : aparecerSubiendo(escalon(i))}>
              <BloqueGramatica
                nombre={b.nombre}
                resumen={b.resumen}
                total={b.total}
                vistos={b.vistos}
                abierto={buscando || abierto === clave}
                onAlternar={() => setAbierto(abierto === clave ? null : clave)}
              >
                {(avance) =>
                  b.temas.map((tema, n) => (
                    <RenglonTema
                      key={tema.id}
                      tema={tema}
                      niveles={niveles}
                      cerrado={ANUNCIOS_ACTIVOS && MUROS_ACTIVOS && !tema.gratis && !clavesVistas.has(`gramatica:${tema.id}`)}
                      conNota={conNota.has(tema.id)}
                      visto={vistos.has(tema.id)}
                      primero={n === 0}
                      indice={n}
                      avance={avance}
                      onPress={abrirTema}
                    />
                  ))
                }
              </BloqueGramatica>
            </Animated.View>
          );
        })}
      </View>

      {gramatica.temas.length === 0 ? (
        <EmptyState
          icon="book"
          title="Todavía no hay temas cargados"
          body="El contenido llegará con la descarga del paquete."
          actionLabel="Ir a Descargas"
          onAction={() => nav.navigate('Downloads')}
        />
      ) : bloques.length === 0 ? (
        <EmptyState
          title={`Ningún tema coincide con «${consulta.trim()}»`}
          body="Prueba con otra palabra del título, en inglés o en español."
          actionLabel="Borrar búsqueda"
          onAction={() => setConsulta('')}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {
    fontFamily: font.family.body,
    fontSize: font.size.nota,
    color: color.textMuted,
    lineHeight: font.size.nota * 1.45,
  },
  tope: { gap: space.md, marginBottom: space.md },
  /*
   * Los bloques son la unidad que se escanea, asi que necesitan
   * separarse entre si. Sin este espacio, nueve bloques seguidos se
   * leian como una sola lista larga.
   */
  bloques: { gap: space.md },
});
