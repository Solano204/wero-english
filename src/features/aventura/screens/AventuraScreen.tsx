import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import {
  AudioButton,
  Button,
  Card,
  Carga,
  EmptyState,
  Header,
  ProgressBar,
  Screen,
} from '@/shared/ui';
import { useHayMedio } from '@/shared/hooks/useHayMedio';
import { Hueso, HuesoBoton, ProveedorEsqueleto } from '@/shared/ui/esqueleto';
import { BloqueShadowing } from '@/features/aventura/components/BloqueShadowing';
import { EscenaActo } from '@/features/aventura/components/EscenaActo';
import { OpcionesNodo } from '@/features/aventura/components/OpcionesNodo';
import { VistaFinalAventura } from '@/features/aventura/components/VistaFinalAventura';
import { useAventura } from '@/features/aventura/hooks/useAventura';
import { TOTAL_PASOS_ESCENARIO, numeroActo } from '@/domain/aventura';
import { color, font, radius, space } from '@/theme';
import type { RootStackParams } from '@/types/rutas';

type Ruta = RouteProp<RootStackParams, 'Aventura'>;

/**
 * Escena interactiva de Aventura (mockup 45).
 *
 * Flujo por nodo: audio del personaje → 3 opciones (+2 / 0 / -2) →
 * respuesta del personaje → shadowing en voz alta (mismo mecanismo de repetición
 * de EarModeScreen) → siguiente nodo, cambio de acto o desenlace.
 */
export function AventuraScreen() {
  const { params } = useRoute<Ruta>();
  const escenarioId = params?.escenarioId ?? 'esc_01';

  const {
    nav,
    carga,
    escenario,
    avance,
    turno,
    fase,
    eleccion,
    pendiente,
    finalActual,
    rondaShadow,
    shadowActivo,
    shadowCompleto,
    oyendo,
    mostrarOpciones,
    elegirOpcion,
    alternarShadow,
    saltarARepetir,
    siguienteNodo,
    reiniciar,
  } = useAventura(escenarioId);

  return (
    <Screen scroll>
      <Header
        onBack={() => nav.goBack()}
        title={escenario?.titulo ?? 'Aventura'}
        subtitle={escenario ? `${escenario.nivel} · ${escenario.personaje.nombre}` : undefined}
      />

      <Carga
        carga={carga}
        esqueleto={
          <ProveedorEsqueleto etiqueta="Preparando escenario" style={styles.esqueleto}>
            <Hueso width="100%" height={6} radius={radius.pill} />
            <Hueso width="100%" height={112} radius={radius.lg} />
            <HuesoBoton size="lg" />
            <HuesoBoton size="lg" />
            <HuesoBoton size="lg" />
          </ProveedorEsqueleto>
        }
        vacio={
          <EmptyState
            icon="explore"
            title="Escenario no disponible"
            body="No se pudo cargar este escenario."
            actionLabel="Volver al mapa"
            onAction={() => nav.goBack()}
          />
        }
      >
        {(datos) => {
          if (!datos.escenario || !avance) {
            return (
              <EmptyState
                icon="explore"
                title="Escenario no disponible"
                body="No se pudo cargar este escenario."
                actionLabel="Volver al mapa"
                onAction={() => nav.goBack()}
              />
            );
          }

          if (fase === 'final' && finalActual) {
            return (
              <VistaFinalAventura
                tituloEscenario={datos.escenario.titulo}
                finalElegido={finalActual}
                puntos={avance.puntos}
                onReiniciar={() => void reiniciar()}
                onVolverMapa={() => nav.goBack()}
              />
            );
          }

          if (!turno) {
            return (
              <EmptyState
                icon="explore"
                title="Sin nodos en este acto"
                body="Puedes reiniciar este escenario desde el principio."
                actionLabel="Reiniciar escenario"
                onAction={() => void reiniciar()}
              />
            );
          }

          const { acto, nodo } = turno;
          const actoNum = numeroActo(acto.id);
          const pasoActual = Math.min(TOTAL_PASOS_ESCENARIO, avance.pasosHechos + 1);
          const mostrarOpcionesEnPantalla =
            fase === 'eligiendo' || fase === 'respuesta' || fase === 'shadowing';

          return (
            <View style={styles.cuerpo}>
              <View style={styles.progreso}>
                <View style={styles.progresoFila}>
                  <Text style={styles.actoEtiqueta}>
                    Acto {actoNum} de 3 · Turno {avance.nodoIdx + 1} de {acto.nodos.length}
                  </Text>
                  <Text style={styles.puntosEtiqueta}>
                    {avance.puntos >= 0 ? `+${avance.puntos}` : avance.puntos} pts
                  </Text>
                </View>
                <ProgressBar value={pasoActual} total={TOTAL_PASOS_ESCENARIO} />
              </View>

              <Card compacta style={styles.contextoCard}>
                <Text style={styles.contextoTitulo}>{acto.titulo}</Text>
                <Text style={styles.contextoTexto}>{acto.situacion}</Text>
              </Card>

              <EscenaActo escenarioId={datos.escenario.id} actoId={acto.id} />

              <Card elevated style={styles.dialogoCard}>
                <View style={styles.dialogoCabecera}>
                  <Text style={styles.quien}>{acto.quien}</Text>
                  <AudioButton
                    path={nodo.audio}
                    size="md"
                    descripcion={`Escuchar a ${acto.quien}`}
                  />
                </View>
                <Text style={styles.dialogoTexto}>{nodo.texto}</Text>
                <AvisoSinAudio ruta={nodo.audio} />
              </Card>

              {fase === 'personaje' ? (
                <Card compacta style={styles.estadoCard}>
                  <Text style={styles.estadoTexto}>Escuchando a {acto.quien}…</Text>
                  <Button
                    label="Ver opciones"
                    variant="secondary"
                    onPress={mostrarOpciones}
                    full
                  />
                </Card>
              ) : null}

              {mostrarOpcionesEnPantalla ? (
                <OpcionesNodo
                  opciones={nodo.opciones}
                  elegidaIndice={eleccion?.indice ?? null}
                  habilitadas={fase === 'eligiendo'}
                  onElegir={(indice, op) => void elegirOpcion(indice, op)}
                  bajoElegida={
                    (fase === 'respuesta' || fase === 'shadowing') && eleccion ? (
                      <Card compacta style={styles.respuestaCard}>
                        <View style={styles.dialogoCabecera}>
                          <Text style={styles.quien}>{acto.quien} responde</Text>
                          <AudioButton
                            path={eleccion.opcion.respuesta_audio}
                            size="sm"
                            descripcion="Escuchar respuesta"
                          />
                        </View>
                        <Text style={styles.respuestaTexto}>{eleccion.opcion.respuesta_texto}</Text>
                        {fase === 'respuesta' ? (
                          <Button
                            label="Repetir mi frase"
                            variant="secondary"
                            onPress={saltarARepetir}
                            full
                          />
                        ) : null}
                      </Card>
                    ) : null
                  }
                />
              ) : null}

              {fase === 'shadowing' && eleccion ? (
                <BloqueShadowing
                  opcionTexto={eleccion.opcion.texto}
                  audio={eleccion.opcion.audio}
                  oyendo={oyendo}
                  ronda={rondaShadow}
                  activo={shadowActivo}
                  completo={shadowCompleto}
                  esUltimoPaso={pendiente?.estado === 'terminado'}
                  onAlternar={alternarShadow}
                  onSiguiente={siguienteNodo}
                />
              ) : null}
            </View>
          );
        }}
      </Carga>
    </Screen>
  );
}

/** El aviso bajo la línea del personaje mientras su audio no está en el teléfono; se quita solo cuando termina de bajar. */
function AvisoSinAudio({ ruta }: { ruta: string | null }) {
  const hay = useHayMedio(ruta);
  if (hay) return null;
  return <Text style={styles.avisoAudio}>Audio pendiente de descarga · lee la línea y elige tu respuesta</Text>;
}

const styles = StyleSheet.create({
  esqueleto: { gap: space.lg },
  cuerpo: { gap: space.md },
  progreso: { gap: space.xs },
  progresoFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  actoEtiqueta: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  puntosEtiqueta: { fontFamily: font.family.bodyStrong, fontSize: font.size.xs, color: color.accent },
  contextoCard: { gap: space.xs },
  contextoTitulo: { fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  contextoTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.sm,
    color: color.textMuted,
    lineHeight: font.size.sm * 1.45,
  },
  dialogoCard: { gap: space.sm },
  dialogoCabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  quien: {
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.accent,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  dialogoTexto: {
    fontFamily: font.family.heading,
    fontSize: font.size.lg,
    color: color.text,
    lineHeight: font.size.lg * 1.4,
  },
  avisoAudio: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  estadoCard: { gap: space.sm },
  estadoTexto: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted, textAlign: 'center' },
  respuestaCard: { gap: space.sm },
  respuestaTexto: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.text,
    lineHeight: font.size.md * 1.45,
  },
});
