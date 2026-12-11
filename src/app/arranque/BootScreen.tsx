import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button, ProgressBar, Screen, Icon } from '@/shared/ui';
import { seedCatalog } from '@/data/semilla/sembrar';
import { getDb, getFallosMigracion } from '@/data/cliente';
import { registrarFalla } from '@/services/fallas';
import { ENTRADAS_CATALOGO } from '@/data/resumenContenido';
import { useAuthStore } from '@/estado/useAuthStore';
import * as audio from '@/services/audio';
import * as notifications from '@/services/notificaciones';
import { acento, color, font, space } from '@/theme';
import { marcar } from '@/shared/utils/marcasArranque';
import { trasArranque } from '@/services/trasArranque';

/**
 * Arranque. Hace el trabajo pesado una sola vez: migraciones y sembrado del catálogo. El modo de
 * audio y el canal de notificación quedan para después del primer cuadro interactivo (trasArranque).
 *
 * Se muestra una barra real, no un spinner indefinido: sembrar 1,524
 * entradas toma unos segundos en la primera instalación y sin progreso
 * el usuario cree que se colgó.
 */
export function BootScreen() {
  const restore = useAuthStore((s) => s.restore);
  const [step, setStep] = useState('Preparando');
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let alive = true;
    setError(null);
    setStep('Preparando');
    setDone(0);
    setTotal(0);

    (async () => {
      try {
        setStep('Abriendo la base');
        await getDb();
        for (const f of getFallosMigracion()) {
          void registrarFalla(new Error(f.mensaje), `db:migracion-v${f.version}`, 'Boot');
        }
        marcar('base');

        if (ENTRADAS_CATALOGO === 0) {
          // Sin datos la app arranca igual: la pantalla de diagnóstico
          // dice qué falta. Es preferible a una pantalla negra.
          if (__DEV__) console.warn('[boot] catalogo.json vacío');
        } else {
          // seedCatalog decide si hace falta sembrar (conteo, audio
          // faltante o versión de catálogo); aquí solo se llama siempre.
          setStep('Instalando el catálogo');
          setTotal(ENTRADAS_CATALOGO);
          await seedCatalog((p) => {
            if (alive) setDone(p.done);
          });
        }

        marcar('catalogo');
        // El modo de audio y el canal de notificaciones no hacen falta para ver Practicar: corren después de que
        // es interactivo. El primer play() de una frase prepara el audio por su cuenta si todavía no está.
        trasArranque(() => audio.asegurarAudioListo('arranque'));
        trasArranque(() => notifications.setupChannel());

        setStep('Casi listo');
        await restore();
      } catch (err) {
        if (!alive) return;
        setError(
          err instanceof Error ? err.message : 'No se pudo iniciar la app.'
        );
      }
    })();

    return () => {
      alive = false;
    };
  }, [restore, intento]);

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.wrap}>
        <Text style={styles.logo}>Wero</Text>

        {error ? (
          <View style={styles.errorBloque}>
            <Icon name="warning" size="xl" color={acento.terracota} />
            <Text style={styles.errorTitulo}>No se pudo iniciar la app.</Text>
            <Text style={styles.error}>{error}</Text>
            <Button
              label="Reintentar"
              onPress={() => setIntento((n) => n + 1)}
              style={styles.reintentar}
              full
            />
          </View>
        ) : (
          <>
            {total > 0 ? (
              <View style={styles.bar}>
                <ProgressBar value={done} total={total} />
                <Text style={styles.step}>{step}</Text>
                <Text style={styles.count}>
                  {done} de {total}
                </Text>
              </View>
            ) : (
              <>
                <ActivityIndicator color={color.primario} />
                <Text style={styles.step}>{step}</Text>
              </>
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
  },
  logo: {
    fontSize: 44,
    fontFamily: font.family.display,
    color: color.text,
    letterSpacing: 44 * -0.015,
  },
  step: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted },
  bar: { width: 220, gap: space.sm, alignItems: 'center' },
  count: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  errorBloque: {
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    alignSelf: 'stretch',
  },
  errorTitulo: {
    fontFamily: font.family.heading,
    fontSize: font.size.lg,
    color: color.text,
    textAlign: 'center',
  },
  error: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.textMuted,
    textAlign: 'center',
    lineHeight: font.size.md * 1.5,
  },
  reintentar: { marginTop: space.sm },
});
