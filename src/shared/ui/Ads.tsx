import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { ANUNCIOS, MUROS_ACTIVOS } from '@/config/anuncios';
import { ANUNCIOS_ACTIVOS } from '@/config/monetizacion';
import { VOZ } from '@/config/voz';
import * as ads from '@/services/anuncios';
import { navigate } from '@/shared/navegacion/navigationRef';
import { color, font, layout, radius, space } from '@/theme';
import { Card } from './Card';
import { Confirmacion } from './Confirmacion';
import { Presionable } from './Presionable';

/**
 * Los anuncios que se pintan (diseño: grupo-10). Todos dicen «Anuncio» y llevan a Planes con «Quitar anuncios».
 *
 * Con ANUNCIOS_ACTIVOS apagado, con un plan de paga o en los 30 minutos del premio, no pintan nada ni ocupan lugar. El
 * de pantalla completa no está aquí: lo pinta Google (`entreActividades`, services/anuncios.ts).
 */
const useHayAnuncios = (): boolean => useSyncExternalStore(ads.suscribirse, ads.hayAnuncios);
const verPlanes = (): void => navigate('Planes', undefined);
const DESDE = Math.min(...VOZ.planes.map((p) => p.precioMxn));
const MINUTOS_PREMIO = ANUNCIOS.premioMs / 60_000;

/** El renglón fijo de abajo en una pantalla de lista. Se quita con el teclado abierto: quedaría pegado a las teclas. */
export function AnuncioBanner() {
  const hay = useHayAnuncios();
  const aLaVista = useIsFocused();
  const [teclado, setTeclado] = useState(false);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    if (!hay) return;
    const oyentes = [Keyboard.addListener('keyboardDidShow', () => setTeclado(true)), Keyboard.addListener('keyboardDidHide', () => setTeclado(false))];
    return () => oyentes.forEach((o) => o.remove());
  }, [hay]);

  const lib = hay ? ads.biblioteca() : null;
  if (!lib || !aLaVista || teclado || fallo) return null;
  return (
    <View style={styles.banner}>
      <View style={styles.renglon}>
        <Text style={styles.etiqueta}>Anuncio</Text>
        <Quitar label="Quitar anuncios" />
      </View>
      <View style={styles.bannerCaja}>
        <lib.BannerAd unitId={ANUNCIOS.unidades.banner} size={lib.BannerAdSize.BANNER} onAdFailedToLoad={() => setFallo(true)} />
      </View>
    </View>
  );
}

/** La tarjeta al terminar una actividad, con la oferta de ver uno con premio. Sin anuncio cargado no pinta nada. */
export function AnuncioNativo({ onPremio }: { onPremio: () => void }) {
  return useHayAnuncios() ? <TarjetaNativa onPremio={onPremio} /> : null;
}

function TarjetaNativa({ onPremio }: { onPremio: () => void }) {
  // The one already loaded: a card that arrived later would push the buttons under the finger.
  const [ad] = useState(ads.tomarNativo);
  const [ofrece] = useState(ads.premioListo);
  const lib = ads.biblioteca();
  useEffect(() => {
    ads.precargar();
    return () => ad?.destroy();
  }, [ad]);

  if (!ad || !lib) return null;
  const { NativeAdView, NativeAsset, NativeAssetType, NativeMediaView } = lib;
  return (
    <View style={styles.nativo}>
      <NativeAdView nativeAd={ad}>
        <Card>
        <View style={styles.renglon}>
          <Text style={styles.pastilla}>Anuncio</Text>
          <Text style={styles.etiqueta}>{ad.advertiser ?? 'Patrocinado'}</Text>
        </View>
        <NativeMediaView style={styles.media} resizeMode="cover" />
        <View style={styles.renglon}>
          <View style={styles.textos}>
            <NativeAsset assetType={NativeAssetType.HEADLINE}>
              <Text style={styles.titular} numberOfLines={1}>
                {ad.headline}
              </Text>
            </NativeAsset>
            {ad.body ? (
              <NativeAsset assetType={NativeAssetType.BODY}>
                <Text style={styles.cuerpo} numberOfLines={2}>
                  {ad.body}
                </Text>
              </NativeAsset>
            ) : null}
          </View>
          {/* The library listens to these touches itself: a button of ours here would swallow them. */}
          {ad.callToAction ? (
            <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
              <Text style={styles.verMas} numberOfLines={1}>
                {ad.callToAction}
              </Text>
            </NativeAsset>
          ) : null}
        </View>
        </Card>
      </NativeAdView>
      <Quitar label={`Quitar anuncios desde $${DESDE} al mes`} />
      {ofrece ? <Quitar label={`Descansar ${MINUTOS_PREMIO} minutos de anuncios`} onPress={onPremio} /> : null}
    </View>
  );
}

/** La oferta del anuncio con premio. Va al final de la pantalla, fuera del scroll; la abre el enlace de la tarjeta. */
export function OfertaPremio({ visible, onCerrar }: { visible: boolean; onCerrar: () => void }) {
  if (!useHayAnuncios()) return null;
  const ver = () => {
    onCerrar();
    void ads.verPremio();
  };
  return (
    <Confirmacion
      visible={visible}
      icono="play"
      tinte="marca"
      titulo={`¿${MINUTOS_PREMIO} minutos sin anuncios?`}
      texto="Mira un anuncio corto ahora y practica media hora sin interrupciones."
      principal={{ label: 'Ver un anuncio', onPress: ver }}
      secundaria={{ label: 'Ahora no', onPress: onCerrar }}
      onCerrar={onCerrar}
    />
  );
}

function Quitar({ label, onPress = verPlanes }: { label: string; onPress?: () => void }) {
  return (
    <Presionable onPress={onPress} accessibilityRole="link" style={styles.enlace}>
      <Text style={styles.enlaceTexto}>{label}</Text>
    </Presionable>
  );
}

/* ============================================================
   Muro por recompensa

   Lo comparten la descarga de packs y el desbloqueo de niveles: el
   usuario ve un video y a cambio abre algo. Siempre voluntario y
   siempre con una salida visible, porque un muro sin salida es una
   reseña de una estrella.
   ============================================================ */

export type ResultadoMuro = 'visto' | 'cancelado' | 'sin_anuncio';

/**
 * El muro es duro: sin ver el anuncio no se abre nada.
 *
 * Queda una sola excepción, y es en desarrollo. Mientras no haya un
 * proveedor conectado, en una build de desarrollo se concede igual;
 * si no, no habría forma de probar la app hasta que AdMob esté puesto,
 * y quedarías sin poder abrir un solo pack en tu propio teléfono.
 *
 * En una build de producción sin proveedor, bloquea. Eso es lo correcto:
 * si el anuncio no carga, no se cobra el contenido por adelantado, pero
 * tampoco se regala. Se le dice al usuario que lo intente más tarde.
 */
export async function pedirRecompensa(): Promise<ResultadoMuro> {
  // Interruptor de monetización: sin anuncios, el trato ya está hecho.
  if (!ANUNCIOS_ACTIVOS || !MUROS_ACTIVOS) return 'visto';
  if (!ads.premioListo()) {
    // __DEV__ lo inyecta Metro; se lee así para que TypeScript no
    // necesite los tipos globales de React Native solo por esta línea.
    const enDesarrollo =
      (globalThis as { __DEV__?: boolean }).__DEV__ === true;
    return enDesarrollo ? 'visto' : 'sin_anuncio';
  }
  const visto = await ads.verPremio();
  return visto ? 'visto' : 'cancelado';
}

/** El texto que se le enseña al usuario según por qué no pasó. */
export function razonMuro(r: ResultadoMuro): string {
  if (r === 'cancelado') {
    return 'Se cerró el anuncio antes de terminar. Puedes intentarlo otra vez.';
  }
  return 'No hay anuncios disponibles en este momento. Intenta en un rato.';
}

const ALTO_BANNER = 50;
const ALTO_MEDIA = 160;

const styles = StyleSheet.create({
  banner: { paddingHorizontal: layout.screenPad, paddingBottom: space.sm, backgroundColor: color.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
  bannerCaja: { minHeight: ALTO_BANNER, alignItems: 'center' },
  renglon: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  etiqueta: { fontFamily: font.family.body, fontSize: font.size.xs, color: color.textMuted },
  pastilla: {
    overflow: 'hidden',
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.xs,
    color: color.text,
    backgroundColor: color.surfaceAlt,
  },
  nativo: { alignSelf: 'stretch' },
  media: { width: '100%', height: ALTO_MEDIA, borderRadius: radius.md, overflow: 'hidden' },
  textos: { flex: 1, gap: space.xs },
  titular: { fontFamily: font.family.heading, fontSize: font.size.md, color: color.text },
  cuerpo: { fontFamily: font.family.body, fontSize: font.size.sm, color: color.textMuted },
  verMas: {
    overflow: 'hidden',
    maxWidth: '45%',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    fontFamily: font.family.bodyStrong,
    fontSize: font.size.sm,
    color: color.text,
  },
  enlace: { minHeight: layout.tapMin, justifyContent: 'center', alignSelf: 'center' },
  enlaceTexto: { fontFamily: font.family.bodyStrong, fontSize: font.size.sm, color: color.accent },
});
