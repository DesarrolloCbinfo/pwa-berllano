import { create } from "zustand";
import { persist } from "zustand/middleware";
import axios from "axios";
import type {
  IRecursoResuelto,
  IRecursoWorker,
  IResolucionDetallada,
  IWorkerIdentidad,
  TipoRecursoWorker,
} from "../interfaces/workerInterfaces";
import { API_CENTRAL_BASE_URL, WORKER_BASE_URL } from "../config/apiUrls";

export { API_CENTRAL_BASE_URL };

const apiCentral = axios.create({
  baseURL: API_CENTRAL_BASE_URL,
  timeout: 15000,
});

// La respuesta del SP viene con nombres de columna en PascalCase;
// el front los normaliza a camelCase.
const mapearRecurso = (row: Record<string, unknown>): IRecursoWorker => ({
  idRecurso: Number(row.IdRecurso) || 0,
  idEmpresa: Number(row.IdEmpresa) || 0,
  idSucursal: Number(row.IdSucursal) || 0,
  caja: Number(row.Caja ?? row.caja) || 0,
  equipo: String(row.Equipo ?? ""),
  recurso: String(row.Recurso ?? "") as TipoRecursoWorker,
  ipWorker: String(row.IpWorker ?? ""),
  hostWorker: (row.HostWorker as string) ?? null,
  puerto: Number(row.Puerto) || 5000,
  nombreDispositivoLocal: (row.NombreDispositivoLocal as string) ?? null,
  activo: Boolean(row.Activo),
  fechaRegistro: (row.FechaRegistro as string) ?? null,
});

// El SP appendea una fila centinela {"r":"Obtener OK"} al final del arreglo
// para confirmar que la llamada fue exitosa. No es un recurso: hay que
// descartarla o se mapearia a una fila basura (equipo "", ipWorker "").
const esFilaCentinela = (row: Record<string, unknown>): boolean =>
  row?.IdRecurso === undefined &&
  row?.Equipo === undefined &&
  row?.IpWorker === undefined &&
  row?.r !== undefined;

// Extrae las filas de recurso de la respuesta del SP, descartando la fila
// centinela. Acepta el arreglo plano [{...},{...},{r:"..."}] que devuelve el
// endpoint actual, y tambien wrappers { tabla: [...] } / { rows: [...] }.
const extraerRecursos = (data: unknown): Record<string, unknown>[] => {
  if (!Array.isArray(data)) return [];

  const filas = data.filter(
    (row): row is Record<string, unknown> =>
      !!row && typeof row === "object" && !esFilaCentinela(row)
  );

  if (filas.length === 1) {
    const unica = filas[0];
    for (const clave of ["tabla", "rows", "datos", "resultado", "items"]) {
      const anidado = unica[clave];
      if (Array.isArray(anidado)) {
        return anidado.filter(
          (row): row is Record<string, unknown> =>
            !!row && typeof row === "object" && !esFilaCentinela(row)
        );
      }
    }
  }

  return filas;
};

// Intenta detectar si ESTA maquina corre un worker (PC de caja) consultando
// su propio localhost. Si responde, devuelve la identidad para cruzarla con
// la tabla de recursos y asignar el equipo automaticamente.
const detectarWorkerLocal = async (): Promise<IWorkerIdentidad | null> => {
  try {
    const { data } = await axios.get<IWorkerIdentidad>(
      `${WORKER_BASE_URL}/api/sistema/identidad`,
      { timeout: 1200 }
    );
    return data;
  } catch {
    return null;
  }
};

// Traduce el fallo de la consulta a la API central a un mensaje util.
// Distingue "no se pudo consultar" (red/401/timeout) de "si se consulto y
// no hay filas", porque son fallos muy distintos para el usuario.
const describirErrorSincronizacion = (e: unknown): string => {
  if (axios.isAxiosError(e)) {
    const status = e.response?.status;
    if (status === 401 || status === 403) {
      return (
        `La API central (${API_CENTRAL_BASE_URL}) rechazo la consulta ` +
        `(${status}). Revisa las credenciales/token o si la API esta apuntando ` +
        `a la base de datos correcta.`
      );
    }
    if (status !== undefined) {
      return `La API central (${API_CENTRAL_BASE_URL}) respondio con error ${status}.`;
    }
    if (e.code === "ECONNABORTED") {
      return `La API central (${API_CENTRAL_BASE_URL}) no respondio a tiempo.`;
    }
    return (
      `No se pudo conectar con la API central (${API_CENTRAL_BASE_URL}). ` +
      `Verifica que este encendida y que la URL sea correcta.`
    );
  }
  return (
    `No se pudo consultar la API central (${API_CENTRAL_BASE_URL}). ` +
    `Verifica que este encendida y que la URL sea correcta.`
  );
};

interface WorkerStore {
  idEmpresaActiva: number | null;
  idSucursalActiva: number | null;
  equipoActivo: string | null;
  equiposPorContexto: Record<string, string>;
  recursosSucursal: IRecursoWorker[];
  esDispositivoMovil: boolean;
  modalSeleccionAbierto: boolean;
  sincronizando: boolean;
  // Ultimo error al consultar la API central. Permite distinguir "no hay
  // recursos registrados" de "no se pudo consultar la API".
  errorSincronizacion: string | null;

  sincronizarContexto: (idEmpresa: number, idSucursal: number) => Promise<void>;
  seleccionarEquipoManual: (equipo: string) => void;
  resolverRecurso: (tipo: TipoRecursoWorker) => IRecursoResuelto | null;
  resolverRecursoDetallado: (
    tipo: TipoRecursoWorker
  ) => IResolucionDetallada;
  abrirModal: () => void;
  cerrarModal: () => void;
}

export const useWorkerStore = create<WorkerStore>()(
  persist(
    (set, get) => ({
      idEmpresaActiva: null,
      idSucursalActiva: null,
      equipoActivo: null,
      equiposPorContexto: {},
      recursosSucursal: [],
      esDispositivoMovil: false,
      modalSeleccionAbierto: false,
      sincronizando: false,
      errorSincronizacion: null,

      sincronizarContexto: async (idEmpresa, idSucursal) => {
        set({
          idEmpresaActiva: idEmpresa,
          idSucursalActiva: idSucursal,
          sincronizando: true,
        });

        const claveContexto = `${idEmpresa}_${idSucursal}`;

        try {
          const { data } = await apiCentral.get<unknown>(
            "/api/RecursosWorker/sp_cat_RecursosWorker_Obtener",
            { params: { idEmpresa, idSucursal } }
          );

          const recursos = extraerRecursos(data).map(mapearRecurso);
          const equipos = [...new Set(recursos.map((r) => r.equipo))].filter(
            (e) => e.trim() !== ""
          );

          set({ recursosSucursal: recursos, errorSincronizacion: null });

          // Sin recursos registrados no hay nada que resolver: se deja el
          // store sin equipo para que el flujo muestre el aviso correcto.
          if (equipos.length === 0) {
            set({
              equipoActivo: null,
              esDispositivoMovil: true,
              modalSeleccionAbierto: false,
            });
            return;
          }

          // 1) equipo guardado para este contexto y que siga existiendo
          const guardado = get().equiposPorContexto[claveContexto];
          if (guardado && equipos.includes(guardado)) {
            set({ equipoActivo: guardado, esDispositivoMovil: false, modalSeleccionAbierto: false });
            return;
          }

          // 2) una sola caja en la sucursal -> se elige sola
          if (equipos.length === 1) {
            set({
              equipoActivo: equipos[0],
              esDispositivoMovil: false,
              modalSeleccionAbierto: false,
              equiposPorContexto: { ...get().equiposPorContexto, [claveContexto]: equipos[0] },
            });
            return;
          }

          // 3) auto-deteccion por worker local (PC de caja)
          const identidad = await detectarWorkerLocal();
          if (identidad) {
            const recursoLocal = recursos.find(
              (r) => identidad.ipsLan.includes(r.ipWorker)
            );
            if (recursoLocal) {
              set({
                equipoActivo: recursoLocal.equipo,
                esDispositivoMovil: false,
                modalSeleccionAbierto: false,
                equiposPorContexto: {
                  ...get().equiposPorContexto,
                  [claveContexto]: recursoLocal.equipo,
                },
              });
              return;
            }
          }

          // 4) tablet/movil o PC no registrada -> elegir manualmente
          set({ esDispositivoMovil: true, modalSeleccionAbierto: equipos.length > 0 });
        } catch (e) {
          // Sin este catch la promesa se rechazaba en silencio: el store
          // quedaba vacio y el usuario veia "Selecciona una caja" sin
          // saber que en realidad nunca se pudo consultar la API central.
          console.error("[useWorkerStore] Error al sincronizar recursos worker:", e);
          set({
            recursosSucursal: [],
            equipoActivo: null,
            esDispositivoMovil: true,
            modalSeleccionAbierto: false,
            errorSincronizacion: describirErrorSincronizacion(e),
          });
        } finally {
          set({ sincronizando: false });
        }
      },

      seleccionarEquipoManual: (equipo) => {
        const { idEmpresaActiva, idSucursalActiva, equiposPorContexto } = get();
        const claveContexto = `${idEmpresaActiva}_${idSucursalActiva}`;
        set({
          equipoActivo: equipo,
          modalSeleccionAbierto: false,
          equiposPorContexto: { ...equiposPorContexto, [claveContexto]: equipo },
        });
      },

      resolverRecurso: (tipo) => {
        const { recursosSucursal, equipoActivo } = get();

        if (!equipoActivo) {
          set({ modalSeleccionAbierto: true });
          return null;
        }

        const fila = recursosSucursal.find(
          (r) => r.equipo === equipoActivo && r.recurso === tipo
        );

        if (!fila) {
          set({ modalSeleccionAbierto: true });
          return null;
        }

        return {
          urlPrimaria: `http://${fila.ipWorker}:${fila.puerto}`,
          urlFallbackMdns: fila.hostWorker ? `http://${fila.hostWorker}:${fila.puerto}` : null,
          nombreDispositivo: fila.nombreDispositivoLocal,
          equipo: fila.equipo,
          caja: fila.caja,
        };
      },

      // Igual que resolverRecurso pero ademas explica por que fallo, para
      // poder mostrar un mensaje util en vez de un "Selecciona una caja"
      // generico que oculta la causa real.
      resolverRecursoDetallado: (tipo) => {
        const {
          recursosSucursal,
          equipoActivo,
          idEmpresaActiva,
          idSucursalActiva,
          errorSincronizacion,
        } = get();

        // Si la consulta a la API central fallo, esa es la causa real: no
        // hay informacion sobre recursos, no que falten recursos.
        if (errorSincronizacion) {
          return {
            recurso: null,
            motivo: "error-sincronizacion" as const,
            mensaje: errorSincronizacion,
            idEmpresaActiva,
            idSucursalActiva,
          };
        }

        if (recursosSucursal.length === 0) {
          return {
            recurso: null,
            motivo: "sin-recursos" as const,
            mensaje:
              "No hay recursos de worker registrados para esta empresa/sucursal. " +
              "Registra el lector de huella desde el selector de caja.",
            idEmpresaActiva,
            idSucursalActiva,
          };
        }

        if (!equipoActivo) {
          return {
            recurso: null,
            motivo: "sin-equipo" as const,
            mensaje: "Selecciona la caja (equipo) que tiene el lector de huella.",
            idEmpresaActiva,
            idSucursalActiva,
          };
        }

        const fila = recursosSucursal.find(
          (r) => r.equipo === equipoActivo && r.recurso === tipo
        );

        if (!fila) {
          const equiposConRecurso = [
            ...new Set(
              recursosSucursal.filter((r) => r.recurso === tipo).map((r) => r.equipo)
            ),
          ];
          return {
            recurso: null,
            motivo: "equipo-sin-recurso" as const,
            mensaje:
              equiposConRecurso.length > 0
                ? `El equipo "${equipoActivo}" no tiene registrado el recurso "${tipo}". ` +
                  `Equipos que si lo tienen: ${equiposConRecurso.join(", ")}.`
                : `Ningun equipo de esta sucursal tiene registrado el recurso "${tipo}".`,
            idEmpresaActiva,
            idSucursalActiva,
          };
        }

        return {
          recurso: {
            urlPrimaria: `http://${fila.ipWorker}:${fila.puerto}`,
            urlFallbackMdns: fila.hostWorker
              ? `http://${fila.hostWorker}:${fila.puerto}`
              : null,
            nombreDispositivo: fila.nombreDispositivoLocal,
            equipo: fila.equipo,
            caja: fila.caja,
          },
          motivo: "ok" as const,
          mensaje: "",
          idEmpresaActiva,
          idSucursalActiva,
        };
      },

      abrirModal: () => set({ modalSeleccionAbierto: true }),
      cerrarModal: () => set({ modalSeleccionAbierto: false }),
    }),
    {
      name: "WorkerStore",
      partialize: (state) => ({
        equipoActivo: state.equipoActivo,
        equiposPorContexto: state.equiposPorContexto,
      }),
    }
  )
);
