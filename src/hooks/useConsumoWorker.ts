import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from "axios";
import { useCallback } from "react";
import Swal from "sweetalert2";
import type {
  ICobroTerminalResumen,
  IRecursoResuelto,
  ITicketLinea,
  IWorkerIdentidad,
  TipoRecursoWorker,
  IBiometriaIdentificarResponse,
} from "../interfaces/workerInterfaces";
import { useWorkerStore } from "../context/useWorkerStore";

const WORKER_KEY = import.meta.env.VITE_WORKER_KEY ?? "key";
const TIMEOUT_MS_DEFAULT = 30_000;
// El pinpad puede tardar ~60s esperando la tarjeta antes de responder.
const TIMEOUT_MS_TERMINAL = 90_000;
// Pre-chequeo: si el worker no contesta en este tiempo, el dispositivo no
// esta en la red de la caja (p. ej. movil en datos o en otro Wi-Fi).
const TIMEOUT_MS_PRECHEQUEO = 3_000;
// El worker hace ping TCP a la pinpad antes de responder.
const TIMEOUT_MS_PRECHEQUEO_TERMINAL = 8_000;

export interface IDisponibilidadWorker {
  ok: boolean;
  motivo: string;
}

const ETIQUETA_RECURSO: Record<TipoRecursoWorker, string> = {
  Tickets: "impresora de tickets",
  Documentos: "impresora de documentos",
  TerminalBanorte: "terminal Banorte",
  LectorHuella: "lector de huella",
};

const avisarNoDisponible = async (motivo: string): Promise<void> => {
  const r = await Swal.fire({
    icon: "warning",
    title: "Terminal o impresora no detectada",
    text: `${motivo} No se registró ninguna venta ni se hizo ningún cargo.`,
    showCancelButton: true,
    confirmButtonText: "Elegir otra caja",
    cancelButtonText: "Cerrar",
  });
  if (r.isConfirmed) useWorkerStore.getState().abrirModal();
};

// Body de POST /api/terminal/cobro (snake_case, contrato del worker).
export interface CobroTerminalRequest {
  monto: number;
  referencia: string;
  no_venta: number;
  usuario_pos: string;
  corte: number;
  corte_parcial: number;
  sucursal: number;
  caja?: number;              // si no viene, usa la del recurso resuelto
  monto_retiro?: number;
  efectivo?: number;
  pago_combinado?: string;
  imprimir_voucher?: boolean;
}

const TIMEOUT_MS_BIOMETRIA = 180_000;

// Body de POST /api/terminal/cobro (snake_case, contrato del worker).
export interface CobroTerminalRequest {
  monto: number;
  referencia: string;
  no_venta: number;
  usuario_pos: string;
  corte: number;
  corte_parcial: number;
  sucursal: number;
  caja?: number;              // si no viene, usa la del recurso resuelto
  monto_retiro?: number;
  efectivo?: number;
  pago_combinado?: string;
  imprimir_voucher?: boolean;
}

const esErrorRed = (error: AxiosError): boolean =>
  !error.response &&
  (error.code === "ERR_NETWORK" ||
    error.code === "ECONNABORTED" ||
    error.message === "Network Error");

const headersWorker = () => ({
  "Content-Type": "application/json",
  "X-Worker-Key": WORKER_KEY,
});

const mostrarError = (error: AxiosError): void => {
  const status = error.response?.status;
  const mensajeServidor =
    (error.response?.data as { mensaje?: string } | undefined)?.mensaje ?? "";

  if (status === 503) {
    Swal.fire({
      icon: "warning",
      title: "Hardware desconectado",
      text: mensajeServidor || "Verifica que la impresora esté encendida y conectada por USB.",
    });
  } else if (status === 423) {
    Swal.fire({
      icon: "info",
      title: "Recurso ocupado",
      text: mensajeServidor || "Espera un momento, la impresora está procesando otro trabajo.",
    });
  } else if (status === 408) {
    Swal.fire({
      icon: "warning",
      title: "Tiempo de espera agotado",
      text: mensajeServidor || "Vuelve a intentar la operación.",
    });
  } else if (status === 422) {
    Swal.fire({
      icon: "error",
      title: "Error de configuración",
      text: mensajeServidor || "La impresora asignada a esta caja no fue encontrada.",
    });
  } else if (status === 401) {
    Swal.fire({
      icon: "error",
      title: "Sin autorizaciA3n",
      text: "La llave del worker no coincide. Revisa la configuraciA3n (VITE_WORKER_KEY).",
    });
  } else if (status === 404) {
    Swal.fire({
      icon: "info",
      title: "Sin coincidencia",
      text: mensajeServidor || "Huella no identificada en el padrón.",
    });
  } else {

    Swal.fire({
      icon: "error",
      title: "Sin conexión al Worker",
      text:
        mensajeServidor ||
        "No se pudo conectar con el Worker de la caja seleccionada. Verifica que tu dispositivo esté en la misma red Wi-Fi de la sucursal.",
    });
  }
};

// Variante para cobros de terminal: un timeout o un error de red no confirma
// que el cargo no se haya aplicado, asi que el mensaje pide conciliar antes
// de reintentar en lugar de invitar a repetir la operacion.
const mostrarErrorCobro = (error: AxiosError): void => {
  const status = error.response?.status;
  const mensajeServidor =
    (error.response?.data as { mensaje?: string } | undefined)?.mensaje ?? "";

  if (status === 400) {
    Swal.fire({
      icon: "warning",
      title: "Cargo no confirmado",
      text: mensajeServidor || "El worker rechazo el cobro.",
    });
  } else if (status === 401) {
    Swal.fire({
      icon: "error",
      title: "Sin autorización",
      text: "La llave del worker no coincide. Revisa la configuración (VITE_WORKER_KEY).",
    });
  } else {
    Swal.fire({
      icon: "warning",
      title: "Resultado del cargo desconocido",
      text:
        mensajeServidor ||
        "No se pudo confirmar el cobro con la terminal. No vuelva a cobrar; solicite conciliación del folio antes de intentar otro cargo.",
    });
  }
};

// Ejecuta una peticion contra el worker intentando primero la IP LAN y, si
// falla por red, una vez mas contra el hostname mDNS (.local) que sirve de
// respaldo para tablets/iPads en el mismo Wi-Fi.
const ejecutarPeticionWorker = async <T = any>(
  resuelto: IRecursoResuelto,
  config: Omit<AxiosRequestConfig, "baseURL">,
  timeoutMs = TIMEOUT_MS_DEFAULT,
  permitirFallback = true
): Promise<AxiosResponse> => {
  const cfg = (base: string): AxiosRequestConfig => ({
    ...config,
    baseURL: base,
    timeout: timeoutMs,
    headers: { ...headersWorker(), ...(config.headers as object) },
  });

  try {
      return await axios.request<T>(cfg(resuelto.urlPrimaria));

  } catch (e) {
    const error = e as AxiosError;
    if (permitirFallback && esErrorRed(error) && resuelto.urlFallbackMdns) {
      return await axios.request(cfg(resuelto.urlFallbackMdns));
    }
    throw error;
  }
};

export const useConsumoWorker = () => {
  const resolverRecurso = useWorkerStore((s) => s.resolverRecurso);
  const resolverRecursoDetallado = useWorkerStore(
    (s) => s.resolverRecursoDetallado
  );

  const resolverYMostrar = useCallback(
    (tipo: TipoRecursoWorker, mostrarAviso = true): IRecursoResuelto | null => {
      // Se usa la version detallada para poder explicar la causa real del
      // fallo en vez de un generico "Selecciona una caja".
      const detalle = resolverRecursoDetallado(tipo);
      if (detalle.recurso) return detalle.recurso;

      if (mostrarAviso) {
        Swal.fire({
          icon: detalle.motivo === "error-sincronizacion" ? "error" : "info",
          title:
            detalle.motivo === "error-sincronizacion"
              ? "No se pudo consultar la API central"
              : detalle.motivo === "sin-recursos"
              ? "Sin recursos de worker"
              : "Selecciona una caja",
          text:
            detalle.mensaje ||
            "No hay un equipo/worker configurado para esta operación. Elige la caja a utilizar.",
        });
      }
      return null;
    },
    [resolverRecursoDetallado]
  );

  const imprimirTicketWorker = useCallback(
    async (lineas: ITicketLinea[]): Promise<boolean> => {
      const resuelto = resolverYMostrar("Tickets");
      if (!resuelto) return false;

      try {
        await ejecutarPeticionWorker(resuelto, {
          method: "POST",
          url: "/api/impresion/ticket",
          data: {
            recurso: resuelto.nombreDispositivo ?? "",
            ticket_dataset: lineas,
          },
        });
        return true;
      } catch (e) {
        mostrarError(e as AxiosError);
        return false;
      }
    },
    [resolverYMostrar]
  );

  const imprimirDocumentoWorker = useCallback(
    async (urlFile: string, recursoOverride?: string): Promise<boolean> => {
      const resuelto = resolverYMostrar("Documentos");
      if (!resuelto) return false;

      try {
        await ejecutarPeticionWorker(resuelto, {
          method: "POST",
          url: "/api/impresion/documento",
          data: {
            url_file: urlFile,
            recurso: recursoOverride ?? resuelto.nombreDispositivo ?? "",
          },
        });
        return true;
      } catch (e) {
        mostrarError(e as AxiosError);
        return false;
      }
    },
    [resolverYMostrar]
  );

  // Health check puntual hacia un worker (para el badge "En linea" del modal).
  const verificarEstadoWorker = useCallback(
    async (ipWorker: string, puerto: number): Promise<IWorkerIdentidad | null> => {
      try {
        const { data } = await axios.get<IWorkerIdentidad>(
          `http://${ipWorker}:${puerto}/api/sistema/identidad`,
          { timeout: 2000 }
        );
        return data;
      } catch {
        try {
          // segundo intento por si la IP esta obsoleta y el hostname si responde
          const fila = useWorkerStore
            .getState()
            .recursosSucursal.find((r) => r.ipWorker === ipWorker);
          if (!fila?.hostWorker) return null;
          const { data } = await axios.get<IWorkerIdentidad>(
            `http://${fila.hostWorker}:${puerto}/api/sistema/identidad`,
            { timeout: 2000 }
          );
          return data;
        } catch {
          return null;
        }
      }
    },
    []
  );

  // POST /api/terminal/cobro al worker del equipo activo. La caja sale del
  // recurso 'TerminalBanorte' seleccionado (mismo worker, varias cajas).
  // Con no_venta > 0 el worker registra sp_registra_pago_banorte2026 e
  // imprime el voucher en la impresora 'Tickets' de esa caja.
  const cobrarTerminalWorker = useCallback(
    async (req: CobroTerminalRequest): Promise<ICobroTerminalResumen | null> => {
      const resuelto = resolverYMostrar("TerminalBanorte");
      if (!resuelto) return null;

      try {
        const { data } = await ejecutarPeticionWorker(
          resuelto,
          {
            method: "POST",
            url: "/api/terminal/cobro",
            data: {
              monto: req.monto,
              referencia: req.referencia,
              no_venta: req.no_venta,
              usuario_pos: req.usuario_pos,
              corte: req.corte,
              corte_parcial: req.corte_parcial,
              sucursal: req.sucursal,
              caja: req.caja ?? resuelto.caja,
              monto_retiro: req.monto_retiro ?? 0,
              efectivo: req.efectivo ?? 0,
              pago_combinado: req.pago_combinado ?? "",
              imprimir_voucher: req.imprimir_voucher ?? true,
            },
          },
          TIMEOUT_MS_TERMINAL,
          // Un cobro nunca se reintenta solo: replicar el POST tras un
          // timeout podria duplicar el cargo en la terminal.
          false
        );
        return data as ICobroTerminalResumen;
      } catch (e) {
        const error = e as AxiosError;
        // TerminalController devuelve la declinacion como HTTP 400 con el
        // resumen completo: es una respuesta valida, no un error de red.
        const cuerpo = error.response?.data as ICobroTerminalResumen | undefined;
        if (error.response?.status === 400 && cuerpo?.aprobada === false && typeof cuerpo.mensajeRespuesta === "string") {
          return cuerpo;
        }
        mostrarErrorCobro(error);
        return null;
      }
    },
    [resolverYMostrar]
  );

  const enrolarHuellaWorker = useCallback(
    async (empleado: string): Promise<string | null> => {
      const resuelto = resolverYMostrar("LectorHuella");
      if (!resuelto) return null;

      try {
        const { data } = await ejecutarPeticionWorker<string>(
          resuelto,
          {
            method: "POST",
            url: "/api/biometria/huella",
            data: { empleado },
          },
          TIMEOUT_MS_BIOMETRIA
        );
        return data;
      } catch (e) {
        mostrarError(e as AxiosError);
        return null;
      }
    },
    [resolverYMostrar]
  );

  const verificarHuellaWorker = useCallback(
    async (empleado: string): Promise<number | null> => {
      const resuelto = resolverYMostrar("LectorHuella");
      if (!resuelto) return null;

      try {
        const { data } = await ejecutarPeticionWorker<number>(
          resuelto,
          {
            method: "POST",
            url: `/api/biometria/verificar/${encodeURIComponent(empleado)}`,
          },
          30_000
        );
        return data;
      } catch (e) {
        mostrarError(e as AxiosError);
        return null;
      }
    },
    [resolverYMostrar]
  );

  const identificarHuellaWorker = useCallback(
    async (opciones?: { silenciarErrores?: boolean }): Promise<string | null> => {
      const silenciarErrores = opciones?.silenciarErrores ?? false;
      const resuelto = resolverYMostrar("LectorHuella", !silenciarErrores);
      if (!resuelto) return null;

      try {
        const { data } = await ejecutarPeticionWorker<IBiometriaIdentificarResponse>(
          resuelto,
          {
            method: "POST",
            url: "/api/biometria/identificar",
          },
          30_000
        );
        return data?.claveEmpleado ?? null;
      } catch (e) {
        if (!silenciarErrores) mostrarError(e as AxiosError);
        return null;
      }
    },
    [resolverYMostrar]
  );

  const recargarCacheHuellasWorker = useCallback(async (): Promise<boolean> => {
    const resuelto = resolverYMostrar("LectorHuella");
    if (!resuelto) return false;

    try {
      await ejecutarPeticionWorker(resuelto, {
        method: "POST",
        url: "/api/biometria/recargar-cache",
      });
      return true;
    } catch (e) {
      mostrarError(e as AxiosError);
      return false;
    }
  }, [resolverYMostrar]);

  // Pre-chequeo rapido (segundos) antes de registrar una venta o cobrar:
  // worker alcanzable, pinpad en linea e impresora instalada. Sin esto, un
  // movil en otra red se quedaba hasta 90 s esperando al cobro y la venta ya
  // habia quedado registrada en el servidor.
  const verificarDisponibilidadWorker = useCallback(
    async (
      tipos: TipoRecursoWorker[],
      opciones: { sucursal?: number; mostrarAviso?: boolean } = {}
    ): Promise<IDisponibilidadWorker> => {
      const mostrarAviso = opciones.mostrarAviso ?? true;
      const sucursal = opciones.sucursal ?? useWorkerStore.getState().idSucursalActiva ?? 0;
      const fallar = async (motivo: string): Promise<IDisponibilidadWorker> => {
        if (mostrarAviso) await avisarNoDisponible(motivo);
        return { ok: false, motivo };
      };

      // 1) El equipo seleccionado tiene configurados los recursos pedidos
      const resueltos = new Map<TipoRecursoWorker, IRecursoResuelto>();
      for (const tipo of tipos) {
        const r = resolverRecurso(tipo);
        if (!r) {
          return fallar(`El equipo seleccionado no tiene ${ETIQUETA_RECURSO[tipo]} configurada. Elige otra caja.`);
        }
        resueltos.set(tipo, r);
      }
      const ref = resueltos.values().next().value as IRecursoResuelto;

      // 2) Worker alcanzable (IP LAN y, si no, mDNS) con timeout corto
      let base: string | null = null;
      for (const url of [ref.urlPrimaria, ref.urlFallbackMdns]) {
        if (!url) continue;
        try {
          await axios.get(`${url}/api/sistema/identidad`, { timeout: TIMEOUT_MS_PRECHEQUEO });
          base = url;
          break;
        } catch {
          // probar el siguiente
        }
      }
      if (!base) {
        return fallar(
          `No se detectó el equipo "${ref.equipo}" (${ref.urlPrimaria.replace("http://", "")}). ` +
          "Conéctate a la red Wi-Fi de la sucursal o verifica que la PC de caja esté encendida."
        );
      }

      // 3) Pinpad en linea (ping TCP que hace el propio worker)
      const terminal = resueltos.get("TerminalBanorte");
      if (terminal) {
        try {
          const { data } = await axios.get<{ caja: number; online: boolean }[]>(
            `${base}/api/terminal/terminales`,
            {
              params: { sucursal, verificarPing: true },
              headers: headersWorker(),
              timeout: TIMEOUT_MS_PRECHEQUEO_TERMINAL,
            }
          );
          const fila = Array.isArray(data) ? data.find((t) => t.caja === terminal.caja) : undefined;
          if (!fila) {
            return fallar(`No hay terminal Banorte configurada para la caja ${terminal.caja} en el equipo "${terminal.equipo}".`);
          }
          if (!fila.online) {
            return fallar(
              `No se detectó la terminal (pinpad) de la caja ${terminal.caja}. ` +
              "Verifica que esté encendida y conectada a la red."
            );
          }
        } catch (e) {
          const status = (e as AxiosError).response?.status;
          return fallar(
            status === 401
              ? "La llave del worker no coincide (VITE_WORKER_KEY). No se puede usar la terminal."
              : "No se pudo verificar la terminal con el equipo de caja. Intenta de nuevo."
          );
        }
      }

      // 4) Impresora de tickets instalada en la PC del worker
      const tickets = resueltos.get("Tickets");
      if (tickets) {
        let instalada = true;
        try {
          const { data } = await axios.get<
            { caja: number; impresoras: { recurso: string; instaladaLocal: boolean }[] }[]
          >(`${base}/api/sistema/cajas`, { params: { sucursal }, timeout: TIMEOUT_MS_PRECHEQUEO_TERMINAL });
          const caja = Array.isArray(data) ? data.find((c) => c.caja === tickets.caja) : undefined;
          const imp = caja?.impresoras?.find((i) => i.recurso === "Tickets");
          if (imp) instalada = imp.instaladaLocal;
        } catch {
          // Si el diagnostico falla no se bloquea: el worker ya respondio.
        }
        if (!instalada) {
          const motivo = `No se detectó la impresora de tickets "${tickets.nombreDispositivo ?? ""}" en el equipo "${tickets.equipo}".`;
          if (!mostrarAviso) return { ok: false, motivo };
          const r = await Swal.fire({
            icon: "warning",
            title: "Impresora no detectada",
            text: `${motivo} El ticket y el voucher no se imprimirán. ¿Deseas continuar?`,
            showCancelButton: true,
            confirmButtonText: "Continuar sin imprimir",
            cancelButtonText: "Cancelar",
          });
          if (!r.isConfirmed) return { ok: false, motivo };
        }
      }

      return { ok: true, motivo: "" };
    },
    [resolverRecurso]
  );

  return {
    imprimirTicketWorker,
    imprimirDocumentoWorker,
    verificarEstadoWorker,
    cobrarTerminalWorker,
    enrolarHuellaWorker,
    verificarHuellaWorker,
    identificarHuellaWorker,
    recargarCacheHuellasWorker,
    verificarDisponibilidadWorker,
  };
};

export default useConsumoWorker;
