import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { conteo } from '@/domain/texto';
import { Mosaico } from '@/features/inicio/components/Mosaico';
import { RutinaHoy } from '@/features/inicio/components/RutinaHoy';
import { TarjetaWero } from '@/features/inicio/components/TarjetaWero';
import { useInicio } from '@/features/inicio/hooks/useInicio';
import { ICONO_MODO } from '@/shared/navegacion/iconosModo';
import { MODOS } from '@/shared/navegacion/modos';
import { Card, ErrorCarga, Fila, Icon, IconButton, ListaFilas, Presionable, Screen, TituloGrande } from '@/shared/ui';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { acento, color, font, layout, radius, space } from '@/theme';

/** El alto de la tarjeta de la rutina: el hueco se reserva para que nada salte al cargar. */
const ALTO_RUTINA = 212;

function ChipRacha({ dias, onPress }: { dias: number; onPress: () => void }) {
  return (
    <Presionable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Racha: ${conteo(dias, 'día')}. Ver tu progreso`} style={styles.racha}>
      <Icon name="fire" size="sm" color={color.star} />
      <Text style={styles.rachaNumero}>{dias}</Text>
    </Presionable>
  );
}

/** Inicio, la primera pestaña: hablar con Wero, la rutina de hoy y accesos a lo demás. */
export function InicioScreen() {
  const { nav, carga, nombre, falloMigracion } = useInicio();
  const { datos } = carga;
  const verProgreso = () => nav.navigate('Progress');

  return (
    <Screen scroll edges={['top']} alRefrescar={carga.refrescar} style={styles.contenido}>
      <TituloGrande
        saludo={nombre ? `Hola, ${nombre}` : 'Hola'}
        titulo="¿Qué practicamos hoy?"
        derecha={
          <>
            {datos && datos.racha > 0 ? <ChipRacha dias={datos.racha} onPress={verProgreso} /> : null}
            <IconButton icono="progress" etiqueta="Tu progreso" tamano="sm" onPress={verProgreso} />
          </>
        }
      />

      {falloMigracion ? (
        <Card compacta onPress={() => nav.navigate('Diagnostics')} accessibilityLabel={`Error en migración v${falloMigracion.version}. Toca para ver Diagnóstico.`}>
          <Text style={styles.fallo}>{`Falló migración de base v${falloMigracion.version}: ${falloMigracion.mensaje}`}</Text>
        </Card>
      ) : null}

      <TarjetaWero minutos={datos?.minutos} onEmpezar={() => nav.navigate('ConversacionVoz')} />

      {carga.estado === 'error' ? (
        <ErrorCarga onReintentar={carga.reintentar} />
      ) : datos ? (
        <RutinaHoy
          datos={datos}
          onEstudiar={(modo) => nav.navigate('Study', modo ? { modo } : undefined)}
          onAlAzar={() => nav.navigate('Study', { modo: 'rutina' })}
        />
      ) : (
        <View style={styles.reservaRutina}>
          {carga.demora ? (
            <ProveedorEsqueleto etiqueta="Cargando tu rutina de hoy" mostrarEtiqueta={false}>
              <Hueso height={ALTO_RUTINA} radius={radius.lg} />
            </ProveedorEsqueleto>
          ) : null}
        </View>
      )}

      <View style={styles.mosaicos}>
        <Mosaico titulo="Clips" detalle="Escenas de series con subtítulos en los dos idiomas" icono="play" tinte="oscuro" oscuro onPress={() => nav.navigate('Clips')} />
        <Mosaico titulo="Shadowing" detalle="Repite al mismo tiempo que un nativo" icono="repeat" tinte="marca" onPress={() => nav.navigate('Shadowing')} />
      </View>
      <ListaFilas>
        <Fila titulo="Modo aventura" detalle="Lo que dices cambia la historia" icono="explore" tinte="aviso" onPress={() => nav.navigate('AventuraMapa')} />
      </ListaFilas>

      <SectionTitle title="Explora más" variante="etiqueta" actionLabel="Ver todo" onAction={() => nav.navigate('Main', { screen: 'Practice' })} />
      <ListaFilas>
        <Fila titulo="Vocabulario" detalle="Frases por mundo, con su audio" icono="book" onPress={() => nav.navigate('Main', { screen: 'Explore' })} />
        <Fila titulo={MODOS.gramatica.titulo} detalle={MODOS.gramatica.corta} icono="list" onPress={() => nav.navigate('Gramatica')} />
        <Fila titulo={MODOS.phrasal.titulo} detalle={MODOS.phrasal.corta} icono={ICONO_MODO.phrasal} onPress={() => nav.navigate('Phrasal')} />
        <Fila titulo="Juegos" detalle="Colmena, Pares, Caída y Cázala" icono="game" onPress={() => nav.navigate('Main', { screen: 'Practice' })} />
      </ListaFilas>
    </Screen>
  );
}

const styles = StyleSheet.create({
  contenido: { gap: space.md },
  racha: {
    minHeight: layout.tapMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.cardVidrio,
  },
  rachaNumero: { fontFamily: font.family.heading, fontSize: font.size.fila, color: color.text },
  fallo: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: acento.terracota },
  reservaRutina: { height: ALTO_RUTINA },
  mosaicos: { flexDirection: 'row', gap: space.md },
});
