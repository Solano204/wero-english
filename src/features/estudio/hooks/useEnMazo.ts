import { useCallback, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { isFavorite, toggleFavorite } from '@/data/repos/tarjetas';
import { useAuthStore } from '@/estado/useAuthStore';
import { sinEsperar } from '@/services/fallas';

/** Si la frase está en Mi mazo, y ponerla o quitarla. Se relee al volver del detalle, donde también se puede cambiar. */
export function useEnMazo(entryId: number) {
  const user = useAuthStore((s) => s.user);
  const [enMazo, setEnMazo] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let vigente = true;
      sinEsperar(isFavorite(user.id, entryId).then((v) => {
        if (vigente) setEnMazo(v);
      }), 'estudio:enMazo');
      return () => {
        vigente = false;
      };
    }, [user, entryId])
  );

  const cambiar = async () => {
    if (!user) return;
    const ahora = await toggleFavorite(user.id, entryId);
    setEnMazo(ahora);
    AccessibilityInfo.announceForAccessibility(ahora ? 'Guardada en Mi mazo' : 'Quitada de Mi mazo');
  };
  return { enMazo, alternar: () => sinEsperar(cambiar(), 'estudio:mazo') };
}
