import React from 'react';
import { conteo } from '@/domain/texto';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Carga, EmptyState, Header, Icon, ProgressBar, Screen } from '@/shared/ui';
import { MUROS_ACTIVOS } from '@/config/anuncios';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { color, font, space } from '@/theme';
import { TarjetaPaquete } from '@/features/ajustes/components/TarjetaPaquete';
import { sinEsperar } from '@/services/fallas';
import { todoIncluido, useDescargas } from '@/features/ajustes/hooks/useDescargas';

/**
 * P-15, administrar descargas.
 *
 * Todos los packs son gratis. Lo único que se administra aquí es cuánto
 * espacio ocupan en el teléfono, no si se pagan.
 */
export function DownloadsScreen() {
  const { nav, progress, errors, cancelar, hoja, descargar, descargarPaquete, packs, enTelefono, carga } = useDescargas();
  const incluido = todoIncluido();
  const totalMb = packs.reduce((sum, p) => sum + p.peso_mb, 0);
  const enTelefonoMb = packs.filter((p) => enTelefono(p.id)).reduce((sum, p) => sum + p.peso_mb, 0);

  return (
    <Screen scroll>
      <Header
        onBack={() => nav.goBack()}
        title="Descargas"
        subtitle="Audio e imágenes de cada pack"
      />

      <TarjetaPaquete onDescargar={() => sinEsperar(descargarPaquete(), 'paquete:descargar')} />

      <Carga carga={carga}>
        {() => (
          <>
            {packs.length > 0 ? (
              <Card compacta style={styles.resumenCard}>
                <View style={styles.resumenFila}>
                  <Text style={styles.resumenValor}>{enTelefonoMb.toFixed(1)} MB</Text>
                  <Text style={styles.resumenTotal}>de {totalMb.toFixed(1)} MB en tu teléfono</Text>
                </View>
                <ProgressBar value={enTelefonoMb} total={Math.max(totalMb, 1)} height={6} />
              </Card>
            ) : null}

            <Text style={styles.intro}>
              {incluido
                ? 'Todo el audio y todas las imágenes ya vienen incluidos en la app. No hay nada que descargar: funciona sin internet.'
                : 'Todos los packs son gratis. Lo único que decides aquí es cuáles guardas en el teléfono para usarlos sin internet.'}
            </Text>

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
  resumenCard: { gap: space.sm, marginBottom: space.md },
  resumenFila: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  resumenValor: { fontFamily: font.family.heading, fontSize: font.size.lg, color: color.text },
  resumenTotal: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  intro: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    lineHeight: font.size.md * 1.6,
    marginBottom: space.lg,
  },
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
