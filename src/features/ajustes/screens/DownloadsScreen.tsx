import React from 'react';
import { conteo } from '@/domain/texto';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Carga, EmptyState, Header, Icon, ProgressBar, Screen } from '@/shared/ui';
import { MUROS_ACTIVOS } from '@/config/anuncios';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { color, font, space } from '@/theme';
import { AvanceBorrado } from '@/features/ajustes/components/AvanceBorrado';
import { ContadorDescarga } from '@/features/ajustes/components/ContadorDescarga';
import { TarjetaPaquete } from '@/features/ajustes/components/TarjetaPaquete';
import { usePaquete } from '@/shared/hooks/usePaquete';
import { sinEsperar } from '@/services/fallas';
import { todoIncluido, useDescargas } from '@/features/ajustes/hooks/useDescargas';

/**
 * P-15, administrar descargas.
 *
 * Todos los packs son gratis. Lo único que se administra aquí es cuánto
 * espacio ocupan en el teléfono, no si se pagan.
 */
export function DownloadsScreen() {
  const { nav, progress, errors, cancelar, hoja, descargar, descargarPaquete, packs, enTelefono, carga, borrado } = useDescargas();
  const incluido = todoIncluido();
  const { fase } = usePaquete();
  // Con todo guardado ya no hay nada que escoger, y la tarjeta de arriba ya lo dice.
  const intro = incluido
    ? 'Todo el audio y todas las imágenes ya vienen incluidos en la app. No hay nada que descargar: funciona sin internet.'
    : fase === 'completo'
      ? null
      : 'Todos los packs son gratis. Lo único que decides aquí es cuáles guardas en el teléfono para usarlos sin internet.';

  return (
    <Screen scroll>
      <Header
        onBack={() => nav.goBack()}
        title="Descargas"
        subtitle="Audio e imágenes de cada pack"
      />

      {borrado ? (
        <Card style={styles.borrando}>
          <AvanceBorrado {...borrado} />
        </Card>
      ) : (
        <TarjetaPaquete onDescargar={() => sinEsperar(descargarPaquete(), 'paquete:descargar')} />
      )}

      {/* From the first frame: comparing thousands of files blocks the timer of the skeleton, and the screen stayed blank. */}
      {carga.estado === 'cargando' ? (
        <Text style={styles.intro} accessibilityLiveRegion="polite">
          Revisando lo que ya está en tu teléfono…
        </Text>
      ) : null}

      <Carga carga={carga}>
        {() => (
          <>
            {borrado ? null : <ContadorDescarga />}

            {intro ? <Text style={styles.intro}>{intro}</Text> : null}

            {packs.length === 0 ? (
              <EmptyState icon="arrow-down" title="Nada para descargar todavía" />
            ) : (
              <View style={styles.list}>
                {packs.map((p) => {
                  const prog = progress[p.id];
                  const err = errors[p.id];
                  const bajando = Boolean(prog);

                  return (
                    <Card key={p.id} compacta style={styles.item}>
                      <View style={styles.head}>
                        <View style={styles.headText}>
                          <Text style={styles.name}>{p.nombre}</Text>
                          <Text style={styles.meta}>
                            {conteo(p.total_entradas, 'frase')} · {p.peso_mb} MB
                          </Text>
                        </View>
                        {enTelefono(p.id) ? (
                          <Icon name="check" size="md" color={color.accent} accessibilityLabel="Ya está en tu teléfono" />
                        ) : bajando ? (
                          <Button
                            label="Cancelar"
                            variant="ghost"
                            onPress={() => cancelar(p.id)}
                          />
                        ) : (
                          <Button
                            label={ANUNCIOS_ACTIVOS && MUROS_ACTIVOS ? 'Ver anuncio y descargar' : 'Descargar'}
                            variant="secondary"
                            disabled={borrado !== null}
                            onPress={() => void descargar(p.id)}
                          />
                        )}
                      </View>

                      {prog ? (
                        <View style={styles.progress}>
                          <ProgressBar value={prog.done} total={prog.total} height={4} />
                          <Text style={styles.progressText}>
                            {prog.done} de {prog.total} archivos
                          </Text>
                        </View>
                      ) : null}

                      {err ? <Text style={styles.error}>{err}</Text> : null}
                    </Card>
                  );
                })}
              </View>
            )}
          </>
        )}
      </Carga>
      {hoja}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    lineHeight: font.size.md * 1.6,
    marginBottom: space.lg,
  },
  borrando: { marginBottom: space.md },
  list: { gap: space.sm },
  item: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  headText: { flex: 1, gap: space.xs },
  name: {
    fontSize: font.size.md,
    fontFamily: font.family.bodyStrong,
    color: color.text,
  },
  meta: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  progress: { gap: space.xs },
  progressText: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  error: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.wrong },
});
