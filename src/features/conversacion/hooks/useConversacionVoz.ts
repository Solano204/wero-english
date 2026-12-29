import { useCallback, useEffect, useRef, useState } from 'react';
import { COBROS_ACTIVOS } from '@/config/monetizacion';
import { VOZ } from '@/config/voz';
import { descontarMinutos, guardarMinutos, leerMinutos } from '@/data/repos/minutosVoz';
import { avisoDeError, avisoDeFin, estadoInicial, otroModo, trasDescontar, trasFallar, type EstadoConversacion } from '@/domain/conversacionVoz';
import { conSaldoServidor, saldoInicial, type ModoVoz, type SaldoVoz } from '@/domain/minutosVoz';
import { saldoDelModo } from '@/domain/vozEnVivo';
import { conConversacion, type ConversacionVoz } from '@/domain/historialVoz';
import { agregarTexto, anotarRevision, anotarSinRevisar, anotarTraduccion, cerrarTurno, marcarInterrumpida, type LineaVoz } from '@/domain/transcripcionVoz';
import { useAuthStore } from '@/estado/useAuthStore';
import { abrirConversacion, saldoServidor, servicioConfigurado, type MotivoFin, type SaldoServidor, type SucesoVoz } from '@/services/conversacionVoz';
import { guardarHistorialVoz, leerHistorialVoz } from '@/services/historialVoz';
import { sinConexion } from '@/services/conexion';
import { registrarFalla, sinEsperar } from '@/services/fallas';
import { useCarga } from '@/shared/hooks/useCarga';
import { useCortarAudioAlSalir } from '@/shared/hooks/useCortarAudioAlSalir';

/** Out of minutes by the phone's count: how long the Worker gets to send its last translation and say goodbye. */
const ESPERA_DESPEDIDA_MS = 5000;

/** `palabra`: the one to practice. Empty: free talk. */
export function useConversacionVoz(palabra = '') {
  const modo: ModoVoz = palabra ? 'palabra' : 'libre';
  const usuarioId = useAuthStore((s) => s.user?.id ?? null);
  const subDeLaCuenta = useAuthStore((s) => s.user?.google_sub ?? null);
  const correoDeLaCuenta = useAuthStore((s) => s.user?.email ?? null);
  const [saldo, setSaldo] = useState<SaldoVoz | null>(null);
  // The free trial of the other mode, once the Worker says it: at the end of this one, it is what can be offered.
  const [saldoOtro, setSaldoOtro] = useState<SaldoVoz | null>(null);
  const [estado, setEstado] = useState<EstadoConversacion | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // What has been said in this conversation, as text: it stays on screen after hanging up, until the next one starts.
  const [lineas, setLineas] = useState<LineaVoz[]>([]);
  // The conversations kept on this phone (text only), and when the one going on now started.
  const [historial, setHistorial] = useState<ConversacionVoz[]>([]);
  const [inicio, setInicio] = useState<number | null>(null);
  const lineasAhora = useRef<LineaVoz[]>([]);
  const historialAhora = useRef<ConversacionVoz[]>([]);
  const inicioAhora = useRef<number | null>(null);
  // When Wero answered the call: the time shown in the summary is spoken time, without the wait to connect.
  const conectadoEn = useRef<number | null>(null);

  useEffect(() => {
    if (usuarioId === null) return;
    let vivo = true;
    void leerHistorialVoz(usuarioId).then((h) => {
      if (!vivo) return;
      historialAhora.current = h;
      setHistorial(h);
    });
    return () => {
      vivo = false;
    };
  }, [usuarioId]);

  /** Keeps the conversation going on now, at the end of each turn, so nothing said is lost. The screen lists it once it ends. */
  const escribirConversacion = useCallback(() => {
    if (usuarioId === null || inicioAhora.current === null) return;
    const segundos = conectadoEn.current === null ? 0 : Math.round((Date.now() - conectadoEn.current) / 1000);
    const h = conConversacion(historialAhora.current, { inicio: inicioAhora.current, lineas: lineasAhora.current, segundos, ...(palabra ? { palabra } : {}) });
    historialAhora.current = h;
    sinEsperar(guardarHistorialVoz(usuarioId, h), 'voz:historial');
  }, [usuarioId, palabra]);

  /** It ended: it is kept and joins the list of conversations. */
  const guardarConversacion = useCallback(() => {
    escribirConversacion();
    setHistorial(historialAhora.current);
  }, [escribirConversacion]);

  const alSuceso = useCallback(
    (s: SucesoVoz) => {
      const l = lineasAhora.current;
      lineasAhora.current =
        s.tipo === 'texto' ? agregarTexto(l, s.quien, s.texto)
        : s.tipo === 'turno' ? cerrarTurno(l)
        : s.tipo === 'interrumpido' ? marcarInterrumpida(l)
        : s.tipo === 'traduccion' ? anotarTraduccion(l, s.dijo, s.es)
        : s.tipo === 'sin_revisar' ? anotarSinRevisar(l, s.turno, s.dijo)
        : anotarRevision(l, s.turno, s.dijo, s.errores);
      setLineas(lineasAhora.current);
      if (s.tipo === 'turno' || s.tipo === 'revision' || s.tipo === 'sin_revisar' || s.tipo === 'traduccion') escribirConversacion();
    },
    [escribirConversacion]
  );
  const cerrarConexion = useRef<(() => void) | null>(null);
  const ultimoCobro = useRef(0);
  const saldoActual = useRef<SaldoVoz | null>(null);

  const ponerSaldo = useCallback((s: SaldoVoz) => {
    saldoActual.current = s;
    setSaldo(s);
  }, []);

  /** The Worker's number replaces the phone's: it is the one that charges and cuts. */
  const alinear = useCallback(
    (servidor: SaldoServidor): SaldoVoz | null => {
      if (usuarioId === null || !saldoActual.current) return null;
      const delModo = saldoDelModo(servidor, modo);
      if (!delModo) return null;
      const s = conSaldoServidor(saldoActual.current, delModo);
      ponerSaldo(s);
      sinEsperar(guardarMinutos(usuarioId, s, modo), 'voz:saldo');
      const otro = otroModo(modo);
      const delOtro = servidor.plan === 'prueba' && servidor.palabraSeg !== undefined ? saldoDelModo(servidor, otro) : null;
      if (delOtro) {
        const o = conSaldoServidor(saldoInicial(VOZ, otro), delOtro);
        setSaldoOtro(o);
        sinEsperar(guardarMinutos(usuarioId, o, otro), 'voz:saldo');
      }
      return s;
    },
    [usuarioId, ponerSaldo, modo]
  );

  // Sin cuenta (invitado) no hay minutos: la carga queda vacía.
  const carga = useCarga(() => (usuarioId === null ? Promise.resolve(null) : leerMinutos(usuarioId, modo)), [usuarioId, modo], {
    esVacio: (s) => s === null,
    // Coming back from Planes, the minutes just bought are already saved on the phone.
    alEnfocar: COBROS_ACTIVOS,
  });
  useEffect(() => {
    if (!carga.datos) return;
    ponerSaldo(carga.datos);
    setEstado(estadoInicial(carga.datos, servicioConfigurado()));
    // The phone's number can be stale (minutes given back, another phone): the Worker is asked with the voice
    // session kept here, which never shows anything. Without one, the phone's number stays until the next conversation.
    let vivo = true;
    void saldoServidor(undefined, subDeLaCuenta).then((servidor) => {
      if (!vivo || !servidor) return;
      const s = alinear(servidor);
      if (s) setEstado((e) => (e === null || e.tipo === 'lista' || e.tipo === 'no_disponible' || e.tipo === 'cerrada' ? estadoInicial(s, servicioConfigurado()) : e));
    });
    return () => {
      vivo = false;
    };
  }, [carga.datos, ponerSaldo, alinear, subDeLaCuenta]);

  const cobrar = useCallback(async (): Promise<SaldoVoz | null> => {
    if (usuarioId === null) return null;
    const ahora = Date.now();
    const s = await descontarMinutos(usuarioId, (ahora - ultimoCobro.current) / 1000, modo, ahora);
    ultimoCobro.current = ahora;
    ponerSaldo(s);
    return s;
  }, [usuarioId, ponerSaldo, modo]);

  const despedida = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Hangs up and keeps what was said. Without a call open there is nothing to do. */
  const colgar = useCallback(() => {
    clearTimeout(despedida.current);
    if (!cerrarConexion.current) return;
    cerrarConexion.current();
    cerrarConexion.current = null;
    guardarConversacion();
  }, [guardarConversacion]);

  useEffect(() => {
    if (estado?.tipo !== 'hablando') return;
    const reloj = setInterval(() => {
      void cobrar().then((s) => {
        if (!s) return;
        setEstado((e) => (e ? trasDescontar(e, s) : e));
        if (trasDescontar({ tipo: 'hablando' }, s).tipo !== 'cerrada' || !cerrarConexion.current) return;
        // The Worker is the one that hangs up, after its last translation; the phone only if it never does.
        guardarConversacion();
        clearTimeout(despedida.current);
        despedida.current = setTimeout(colgar, ESPERA_DESPEDIDA_MS);
      });
    }, VOZ.descuentoCadaSegundos * 1000);
    return () => clearInterval(reloj);
  }, [estado?.tipo, cobrar, guardarConversacion, colgar]);

  /** After a conversation ends, by either side: charge what was spoken and ask the Worker what is really left. */
  const cuadrar = useCallback(async (): Promise<SaldoVoz | null> => {
    const local = await cobrar();
    const servidor = await saldoServidor();
    return (servidor && alinear(servidor)) ?? local;
  }, [cobrar, alinear]);

  const alTerminar = useCallback(
    (motivo: MotivoFin, detalleCierre: string) => {
      cerrarConexion.current = null;
      clearTimeout(despedida.current);
      guardarConversacion();
      setAviso(avisoDeFin(motivo));
      // Who closed it and why stays in the log: on screen, only what the person can do.
      if (detalleCierre && motivo !== 'sin_minutos' && motivo !== 'sesion_max') void registrarFalla(detalleCierre, `voz:cierre-${motivo}`);
      if (motivo === 'sin_minutos' || motivo === 'tope_global') setEstado({ tipo: 'cerrada', motivo });
      void cuadrar().then((s) => {
        if (s) setEstado((e) => (e?.tipo === 'cerrada' ? e : estadoInicial(s, servicioConfigurado())));
      });
    },
    [cuadrar, guardarConversacion]
  );

  const hablar = useCallback(async () => {
    if (estado?.tipo !== 'lista') return;
    if (sinConexion()) return setAviso(avisoDeError('red'));
    setAviso(null);
    lineasAhora.current = [];
    setLineas([]);
    inicioAhora.current = Date.now();
    setInicio(inicioAhora.current);
    conectadoEn.current = null;
    setEstado({ tipo: 'conectando' });
    const cuenta = subDeLaCuenta ? { sub: subDeLaCuenta, correo: correoDeLaCuenta } : null;
    const r = await abrirConversacion(cuenta, alTerminar, undefined, alSuceso, palabra);
    if (!r.ok) {
      setAviso(avisoDeError(r.error));
      setEstado(trasFallar(r.error));
      return;
    }
    cerrarConexion.current = r.cerrar;
    ultimoCobro.current = Date.now();
    conectadoEn.current = ultimoCobro.current;
    alinear(r.saldo);
    setEstado({ tipo: 'hablando' });
  }, [estado?.tipo, subDeLaCuenta, correoDeLaCuenta, alTerminar, alSuceso, alinear, palabra]);

  const terminar = useCallback(async () => {
    if (estado?.tipo !== 'hablando') return;
    colgar();
    const s = await cuadrar();
    if (s) setEstado(estadoInicial(s, servicioConfigurado()));
  }, [estado?.tipo, cuadrar, colgar]);

  useCortarAudioAlSalir(colgar);

  return { carga, saldo, saldoOtro, estado, aviso, lineas, historial, inicio, hablar, terminar };
}
