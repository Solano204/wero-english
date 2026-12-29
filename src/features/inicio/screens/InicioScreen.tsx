import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NOMBRE_MODO } from '@/domain/conversacionVoz';
import { conteo } from '@/domain/texto';
import { Mosaico } from '@/features/inicio/components/Mosaico';
import { OfertaDescarga } from '@/features/inicio/components/OfertaDescarga';
import { RutinaHoy } from '@/features/inicio/components/RutinaHoy';
import { TarjetaWero } from '@/features/inicio/components/TarjetaWero';
import type { Pendientes } from '@/data/repos/seguir';
import { useInicio } from '@/features/inicio/hooks/useInicio';
import { ICONO_MODO } from '@/shared/navegacion/iconosModo';
import { MODOS } from '@/shared/navegacion/modos';
import { Card, ErrorCarga, Fila, Icon, IconButton, ListaFilas, Presionable, ProgressBar, Screen, TituloGrande } from '@/shared/ui';
import { Hueso, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { SectionTitle } from '@/shared/ui/SectionTitle';
import { acento, color, font, layout, radius, space } from '@/theme';

/** El alto de la tarjeta de la rutina: el hueco se reserva para que nada salte al cargar. */
const ALTO_RUTINA = 232;

function ChipRacha({ dias, onPress }: { dias: number; onPress: () => void }) {
  return (
    <Presionable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Racha: ${conteo(dias, 'día')}. Ver tu progreso`} style={styles.racha}>
      <Icon name="fire" size="sm" color={color.star} />
      <Text style={styles.rachaNumero}>{dias}</Text>
    </Presionable>
  );
}

/** «Sigue donde te quedaste»: el último clip que se dejó a medias. */
function SigueClip({ clip, onPress }: { clip: NonNullable<Pendientes['clip']>; onPress: (clipId: string, linea: number) => void }) {
  return (
    <View>
      <SectionTitle title="Sigue donde te quedaste" variante="etiqueta" />
      <ListaFilas>
        <Fila titulo={clip.titulo} detalle={`Clip · línea ${clip.linea} de ${clip.lineas}`} icono="play" tinte="oscuro" onPress={() => onPress(clip.id, clip.linea)}>
          <View style={styles.barra}>
            <ProgressBar value={clip.linea} total={clip.lineas} height={4} />
          </View>
        </Fila>
      </ListaFilas>
    </View>
  );
}

/** Inicio, la primera pestaña: hablar con Wero, practicar una palabra, la rutina de hoy y accesos a lo demás. */
export function InicioScreen() {
  const { nav, carga, pendientes, nombre, falloMigracion } = useInicio();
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
        <Card compacta onPress={() => nav.navigate('Diagnostics')} accessibilityLabel="Algo no se actualizó bien. Cierra la app y ábrela otra vez.">
          <Text style={styles.fallo}>Algo no se actualizó bien. Cierra la app y ábrela otra vez.</Text>
        </Card>
      ) : null}

      <TarjetaWero minutos={datos?.minutos} onEmpezar={() => nav.navigate('ConversacionVoz')} />
      <View style={styles.mosaicos}>
        <Mosaico titulo={NOMBRE_MODO.palabra} detalle="Elige una palabra o frase corta y Wero te ayuda a usarla" icono="target" tinte="marca" onPress={() => nav.navigate('PracticaPalabra')} />
      </View>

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

      <OfertaDescarga onVer={() => nav.navigate('Downloads')} />

      <View style={styles.mosaicos}>
        <Mosaico titulo="Clips" detalle="Escenas de series con subtítulos en los dos idiomas" icono="play" tinte="oscuro" oscuro onPress={() => nav.navigate('Clips')} />
        <Mosaico titulo="Shadowing" detalle="Repite al mismo tiempo que un nativo" icono="repeat" tinte="marca" onPress={() => nav.navigate('Shadowing')} />
      </View>
      <ListaFilas>
        <Fila
          titulo={pendientes?.aventura?.titulo ?? 'Modo aventura'}
          detalle={pendientes?.aventura ? `Lo que dices cambia la historia · Acto ${pendientes.aventura.acto} de 3` : 'Lo que dices cambia la historia'}
          icono="explore"
          tinte="aviso"
          onPress={() => nav.navigate('AventuraMapa')}
        />
      </ListaFilas>

      {pendientes?.clip ? <SigueClip clip={pendientes.clip} onPress={(clipId, linea) => nav.navigate('Clips', { abrir: { clipId, linea } })} /> : null}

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
  barra: { marginTop: space.sm },
  mosaicos: { flexDirection: 'row', gap: space.md },
});
