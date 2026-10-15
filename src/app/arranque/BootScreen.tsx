import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Screen, ProgressBar } from '@/shared/ui';
import { seedCatalog } from '@/data/semilla/sembrar';
import { getDb } from '@/data/cliente';
import { ENTRADAS_CATALOGO } from '@/data/resumenContenido';
import { useAuthStore } from '@/estado/useAuthStore';
import * as audio from '@/services/audio';
import * as notifications from '@/services/notificaciones';
import { color, font, space } from '@/theme';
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

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        setStep('Abriendo la base');
        await getDb();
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
  }, [restore]);

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.wrap}>
        <Text style={styles.logo}>Wero</Text>

        {error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <>
            <Text style={styles.step}>{step}</Text>
            {total > 0 ? (
              <View style={styles.bar}>
                <ProgressBar value={done} total={total} />
                <Text style={styles.count}>
                  {done} de {total}
                </Text>
              </View>
            ) : (
              <ActivityIndicator color={color.accent} />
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
    color: color.accent,
    letterSpacing: 44 * -0.015,
  },
  step: { fontFamily: font.family.body, fontSize: font.size.md, color: color.textMuted },
  bar: { width: 220, gap: space.sm, alignItems: 'center' },
  count: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textFaint },
  error: {
    fontFamily: font.family.body,
    fontSize: font.size.md,
    color: color.wrong,
    textAlign: 'center',
    paddingHorizontal: space.xl,
  },
});
