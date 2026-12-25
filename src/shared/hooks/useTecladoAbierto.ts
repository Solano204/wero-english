import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** ¿Está abierto el teclado? Para quitar lo que se queda fijo abajo mientras se escribe. */
export function useTecladoAbierto(): boolean {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const abre = Keyboard.addListener('keyboardDidShow', () => setAbierto(true));
    const cierra = Keyboard.addListener('keyboardDidHide', () => setAbierto(false));
    return () => {
      abre.remove();
      cierra.remove();
    };
  }, []);
  return abierto;
}
