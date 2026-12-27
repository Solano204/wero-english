import type { CompraDeTienda, Cambio } from '@/domain/cobros';

/** El precio de un plan tal como Google Play se lo va a cobrar a esta persona, y con qué se pide. */
export interface PrecioDeTienda {
  producto: string;
  precio: string;
  oferta: string;
}

/** What Google Play can do for the app. The check swaps it for a fake one. */
export interface Tienda {
  precios: (productos: readonly string[]) => Promise<PrecioDeTienda[]>;
  compradas: () => Promise<CompraDeTienda[]>;
  /** Opens Google's sheet. Ends when the person pays, closes it (it throws, with its `code`) or the change is scheduled. */
  comprar: (p: { producto: string; oferta: string; cuenta: string; cambio: Cambio | null }) => Promise<void>;
}

/** A change set for the next payment may finish without Google Play saying anything else. */
const ESPERA_CAMBIO_MS = 5000;

/** Loaded the first time it is needed: with payments off, Google's library never starts. */
const biblioteca = async () => {
  const iap = await import('expo-iap');
  await iap.initConnection();
  return iap;
};

export const tiendaPlay: Tienda = {
  precios: async (productos) => {
    const iap = await biblioteca();
    const hallados = (await iap.fetchProducts({ skus: [...productos], type: 'subs' })) ?? [];
    return hallados.flatMap((p) => {
      if (p.type !== 'subs' || p.platform !== 'android') return [];
      // The plan at its normal price: any discount Javier creates in Play Console has an id of its own.
      const base = p.subscriptionOffers.find((o) => !o.id || o.id === o.basePlanIdAndroid) ?? p.subscriptionOffers[0];
      return base?.offerTokenAndroid ? [{ producto: p.id, precio: base.displayPrice || p.displayPrice, oferta: base.offerTokenAndroid }] : [];
    });
  },
  compradas: async () => {
    const iap = await biblioteca();
    return (await iap.getAvailablePurchases()).flatMap((c) =>
      c.purchaseToken ? [{ producto: c.productId, token: c.purchaseToken, pendiente: c.purchaseState !== 'purchased', confirmada: 'isAcknowledgedAndroid' in c && c.isAcknowledgedAndroid === true }] : []
    );
  },
  comprar: async ({ producto, oferta, cuenta, cambio }) => {
    const iap = await biblioteca();
    await new Promise<void>((listo, falla) => {
      let espera: ReturnType<typeof setTimeout> | undefined;
      const terminar = (fin: () => void) => {
        clearTimeout(espera);
        oyentes.forEach((o) => o.remove());
        fin();
      };
      const oyentes = [
        iap.purchaseUpdatedListener((c) => terminar(() => (c.purchaseState === 'pending' ? falla({ code: 'pending' }) : listo()))),
        iap.purchaseErrorListener((e) => terminar(() => falla(e))),
      ];
      iap
        .requestPurchase({
          type: 'subs',
          request: {
            google: {
              skus: [producto],
              subscriptionOffers: [{ sku: producto, offerToken: oferta }],
              obfuscatedAccountId: cuenta,
              ...(cambio ? { purchaseToken: cambio.token, subscriptionProductReplacementParams: { oldProductId: cambio.producto, replacementMode: cambio.modo } } : {}),
            },
          },
        })
        .then(() => {
          if (cambio?.modo === 'deferred') espera = setTimeout(() => terminar(listo), ESPERA_CAMBIO_MS);
        })
        .catch((e: unknown) => terminar(() => falla(e)));
    });
  },
};
