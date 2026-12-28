import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { pedirRecompensa, razonMuro } from '@/shared/ui';
import { useAuthStore } from '@/estado/useAuthStore';
import { loadContent } from '@/data/contenido';
import { useBorrado } from './useBorrado';
import { useConsentimiento } from '@/shared/ui/HojaConsentimiento';
import * as downloads from '@/services/descargas';
import { sinEsperar } from '@/services/fallas';
import { packIncluido } from '@/services/media';
import { descargarTodo, estadoPaquete, revisarPaquete, suscribirPaquete } from '@/services/paqueteCompleto';
import { useCarga } from '@/shared/hooks/useCarga';
import type { RootStackParams } from '@/types/rutas';

type Nav = NativeStackNavigationProp<RootStackParams>;

/** Todos los packs vienen completos en el APK: no queda nada por descargar. */
export function todoIncluido(): boolean {
  return loadContent().packs.packs.every((p) => packIncluido(p.id));
}

/** Cambia al terminar cada zip y al terminar todo: cuando un pack pudo quedar completo. No con cada avance de la barra. */
function tramoDeDescarga(): string {
  const { fase, preparando } = estadoPaquete();
  return `${fase} ${preparando?.paquete ?? ''}`;
}

/**
 * Descargas: los paquetes de medios y su estado.
 */
export function useDescargas() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<RouteProp<RootStackParams, 'Downloads'>>();
  const user = useAuthStore((s) => s.user);
  const content = loadContent();

  const [progress, setProgress] = useState<
    Record<string, downloads.DownloadProgress>
  >({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const carga = useCarga(downloads.packsEnTelefono, []);
  const tramo = useSyncExternalStore(suscribirPaquete, tramoDeDescarga);
  const tramoVisto = useRef(tramo);
  const cancel = useRef<Record<string, boolean>>({});
  const { pedir: pedirConsentimiento, hoja } = useConsentimiento();

  const descargarPaquete = async () => {
    if (await pedirConsentimiento('descargas')) await descargarTodo();
  };

  const alEntrar = useEffectEvent(async () => {
    await revisarPaquete();
    if (params?.descargar) await descargarPaquete();
  });
  useEffect(() => sinEsperar(alEntrar(), 'descargas:revisar'), []);

  const { refrescar } = carga;
  // La carga de los packs; el conteo de todo Wero lo rehace quien borra.
  const borrado = useBorrado(() => sinEsperar(refrescar(), 'descargas:borrado'));
  useEffect(() => {
    if (tramoVisto.current === tramo) return;
    tramoVisto.current = tramo;
    sinEsperar(refrescar(), 'descargas:packs');
  }, [tramo, refrescar]);

  const descargar = async (packId: string) => {
    if (!user) return;
    const pack = content.packs.packs.find((p) => p.id === packId);
    if (!pack) return;

    /*
     * Antes de bajar el pack va un anuncio.
     *
     * Este es el único muro de la app y va aquí a propósito: es el
     * momento en que el usuario ya decidió que quiere ese contenido,
     * así que ver el video es un trato, no un peaje sorpresa.
     *
     * Si no hay proveedor conectado, `pedirRecompensa` devuelve
     * 'sin_anuncio' y la descarga procede. Bloquear contenido por un
     * anuncio que no existe es peor que no monetizar.
     *
     * Si el usuario cierra el video antes de tiempo, se cancela la
     * descarga sin regaño y puede volver a intentar.
     */
    setErrors((e) => ({ ...e, [packId]: '' }));
    // La primera vez, la hoja que dice qué ve el servidor de archivos. «Ahora no» no descarga.
    if (!(await pedirConsentimiento('descargas'))) return;
    const trato = await pedirRecompensa();
    if (trato !== 'visto') {
      // Sin anuncio no hay pack. Es el único muro de la app y es
      // duro a propósito: si se concediera igual, el anuncio dejaría
      // de ser un trato y sería un botón que a veces sale.
      setErrors((e) => ({ ...e, [packId]: razonMuro(trato) }));
      return;
    }

    cancel.current[packId] = false;

    const res = await downloads.downloadPack(
      user.id,
      packId,
      (p) => setProgress((s) => ({ ...s, [packId]: p })),
      () => !cancel.current[packId]
    );

    if (res.kind === 'error') {
      setErrors((e) => ({ ...e, [packId]: res.message }));
    }
    setProgress((s) => {
      const next = { ...s };
      delete next[packId];
      return next;
    });
    await Promise.all([refrescar(), revisarPaquete()]);
  };

  const packs = [...content.packs.packs].sort(
    (a, b) => a.orden - b.orden || a.mundo.localeCompare(b.mundo)
  );

  // «Cancelar» de un pack: la descarga en curso lo lee entre archivo y archivo.
  const cancelar = (packId: string) => {
    cancel.current[packId] = true;
  };

  /** Completo en el teléfono, venga del APK o de una descarga. */
  const enTelefono = (packId: string) => packIncluido(packId) || Boolean(carga.datos?.has(packId));

  return { nav, progress, errors, cancelar, hoja, descargar, descargarPaquete, packs, enTelefono, carga, borrado };
}
