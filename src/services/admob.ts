import type { NativeAd } from 'react-native-google-mobile-ads';
import { ANUNCIOS } from '@/config/anuncios';
import type { Proveedor } from '@/services/anuncios';

export type Biblioteca = typeof import('react-native-google-mobile-ads');
export type NativoCargado = NativeAd;

/** What is common to the library's two full screen ads. */
interface AnuncioLleno {
  load: () => void;
  show: () => Promise<void>;
  destroy: () => void;
}
type AlPasar = (tipo: string) => void;
/** One place for a full screen ad: loaded, shown once, and loaded again. */
interface Lleno {
  cargar: () => void;
  listo: () => boolean;
  mostrar: () => Promise<boolean>;
}

const { unidades, caducaMs } = ANUNCIOS;

/** `crear` makes an ad that tells every one of its events. Each load uses a new one: an expired ad cannot be loaded again. */
function lleno(crear: (alPasar: AlPasar) => AnuncioLleno, eventos: { cargado: string; visto: string; cerrado: string; error: string }): Lleno {
  let ad: AnuncioLleno | null = null;
  let cargadoMs: number | null = null;
  let visto = false;
  let fin: ((visto: boolean) => void) | null = null;
  const soltar = (bien: boolean): void => {
    const f = fin;
    ad?.destroy();
    ad = null;
    cargadoMs = null;
    visto = false;
    fin = null;
    f?.(bien);
  };
  const listo = (): boolean => cargadoMs !== null && Date.now() - cargadoMs < caducaMs;
  return {
    listo,
    cargar: () => {
      if (fin || (ad && (cargadoMs === null || listo()))) return;
      soltar(false);
      ad = crear((tipo) => {
        if (tipo === eventos.cargado) cargadoMs = Date.now();
        else if (tipo === eventos.visto) visto = true;
        else if (tipo === eventos.cerrado) soltar(visto);
        else if (tipo === eventos.error) soltar(false);
      });
      ad.load();
    },
    mostrar: () =>
      new Promise((resolver) => {
        if (!ad || !listo() || fin) return resolver(false);
        fin = resolver;
        ad.show().catch(() => soltar(false));
      }),
  };
}

let g: Biblioteca | null = null;
let deInicio: Promise<boolean> | null = null;
let pantalla: Lleno | null = null;
let premio: Lleno | null = null;
let nativo: { ad: NativeAd; cargadoMs: number } | null = null;
let pidiendoNativo = false;

async function iniciar(): Promise<boolean> {
  const lib = await import('react-native-google-mobile-ads');
  // Google's form only appears where the law asks for it. If it could not be asked, what was answered before still counts.
  await lib.AdsConsent.gatherConsent().catch(() => undefined);
  if (!(await lib.AdsConsent.getConsentInfo()).canRequestAds) return false;
  await lib.default().setRequestConfiguration({ maxAdContentRating: lib.MaxAdContentRating.PG });
  await lib.default().initialize();
  const { AdEventType: E, RewardedAdEventType: R } = lib;
  pantalla = lleno(
    (alPasar) => {
      const ad = lib.InterstitialAd.createForAdRequest(unidades.pantalla);
      ad.addAdEventsListener(({ type }) => alPasar(type));
      return ad;
    },
    { cargado: E.LOADED, visto: E.OPENED, cerrado: E.CLOSED, error: E.ERROR }
  );
  premio = lleno(
    (alPasar) => {
      const ad = lib.RewardedAd.createForAdRequest(unidades.premio);
      ad.addAdEventsListener(({ type }) => alPasar(type));
      return ad;
    },
    { cargado: R.LOADED, visto: R.EARNED_REWARD, cerrado: E.CLOSED, error: E.ERROR }
  );
  g = lib;
  return true;
}

function cargarNativo(): void {
  if (!g || pidiendoNativo) return;
  if (nativo && Date.now() - nativo.cargadoMs < caducaMs) return;
  nativo?.ad.destroy();
  nativo = null;
  pidiendoNativo = true;
  g.NativeAd.createForAdRequest(unidades.nativo)
    .then((ad) => {
      nativo = { ad, cargadoMs: Date.now() };
    })
    // No ad for this person right now, or no network: the screen is simply left without a card.
    .catch(() => undefined)
    .finally(() => {
      pidiendoNativo = false;
    });
}

export const admob: Proveedor = {
  // Leaving and entering again does not start it twice; if it could not start, the next time tries again.
  iniciar: () =>
    (deInicio ??= iniciar().then(
      (ok) => {
        if (!ok) deInicio = null;
        return ok;
      },
      (e: unknown) => {
        deInicio = null;
        throw e;
      }
    )),
  precargar: () => {
    cargarNativo();
    pantalla?.cargar();
    premio?.cargar();
  },
  biblioteca: () => g,
  tomarNativo: () => {
    if (!nativo || Date.now() - nativo.cargadoMs >= caducaMs) return null;
    const { ad } = nativo;
    nativo = null;
    return ad;
  },
  pantalla: async () => (await pantalla?.mostrar()) ?? false,
  premioListo: () => premio?.listo() ?? false,
  premio: async () => (await premio?.mostrar()) ?? false,
};

/** Where the law asks for it, the person can change what they answered about ads. */
export async function pideOpcionesDePrivacidad(): Promise<boolean> {
  if (!g) return false;
  const { privacyOptionsRequirementStatus: s } = await g.AdsConsent.getConsentInfo();
  return s === g.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
}
export const abrirOpcionesDePrivacidad = async (): Promise<void> => {
  await g?.AdsConsent.showPrivacyOptionsForm();
};
