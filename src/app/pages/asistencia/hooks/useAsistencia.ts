import { useCallback } from "react";
import useConsumoApi from "../../../../hooks/useConsumoApi";
import type {
  IAsignarHorarioDiaRequest,
  IAsignarHorarioDiaResponse,
  IAsistenciaValidada,
  IBitacoraCruda,
  IConsultarAsistenciasParams,
  IConsultarBitacoraParams,
  IConsultarIncidenciasParams,
  IDepartamentoAsistencia,
  IEmpleadoAsistencia,
  IHorarioCatalogo,
  IHorarioEmpleado,
  IIncidenciaDia,
  IInsertarBitacoraManualRequest,
  IInsertarBitacoraManualResponse,
  IProyectarHorariosRequest,
  IProyectarHorariosResponse,
  IRegistrarChecadorRequest,
  IRegistrarChecadorResponse,
  ISucursalAsistencia,
} from "../interfaces/asistencia";

const BASE_URL = "/api/Asistencia";

interface ITrabajadorApiRow {
  clave_empleado?: string | number;
  nombre?: string;
  apellido_paterno?: string;
  apellido_materno?: string;
}

const limpiarParams = (
  params: Record<string, unknown>
): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      result[key] = value;
    }
  }
  return result;
};

const normalizarClaves = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(normalizarClaves);
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(
      value as Record<string, unknown>
    )) {
      const nuevaClave = key.charAt(0).toLowerCase() + key.slice(1);
      result[nuevaClave] = normalizarClaves(item);
    }
    return result;
  }
  return value;
};

const normalizarRespuesta = <T>(data: unknown): T =>
  normalizarClaves(data) as T;

const normalizarLista = <T>(data: unknown): T[] => {
  const normalizada = normalizarRespuesta<unknown>(data);
  if (Array.isArray(normalizada)) return normalizada as T[];
  if (normalizada && typeof normalizada === "object") return [normalizada as T];
  return [];
};

const normalizarObjeto = <T>(data: unknown): T | null => {
  const normalizada = normalizarRespuesta<unknown>(data);
  if (Array.isArray(normalizada)) {
    return (normalizada[0] as T | undefined) ?? null;
  }
  if (normalizada && typeof normalizada === "object") {
    return normalizada as T;
  }
  return null;
};

const useAsistencia = () => {
  const { consumoApi } = useConsumoApi();

  const consultarCatalogoHorarios = useCallback(async (): Promise<
    IHorarioCatalogo[]
  > => {
    const { data } = await consumoApi.get(
      `${BASE_URL}/sp_api_consultar_catalogo_horarios`
    );
    return normalizarLista<IHorarioCatalogo>(data);
  }, [consumoApi]);

  const consultarSucursales = useCallback(
    async (params?: {
      cia?: number;
      solo_en_linea?: boolean;
    }): Promise<ISucursalAsistencia[]> => {
      const { data } = await consumoApi.get(
        `${BASE_URL}/sp_api_consultar_sucursales`,
        { params: limpiarParams(params ?? {}) }
      );
      return normalizarLista<ISucursalAsistencia>(data);
    },
    [consumoApi]
  );

  const consultarDepartamentos = useCallback(async (): Promise<
    IDepartamentoAsistencia[]
  > => {
    const { data } = await consumoApi.get(
      `${BASE_URL}/sp_api_consultar_departamentos`
    );
    return normalizarLista<IDepartamentoAsistencia>(data);
  }, [consumoApi]);

  const registrarChecador = useCallback(
    async (
      body: IRegistrarChecadorRequest
    ): Promise<IRegistrarChecadorResponse | null> => {
      const { data } = await consumoApi.post(
        `${BASE_URL}/sp_api_registrar_checador`,
        body
      );
      return normalizarObjeto<IRegistrarChecadorResponse>(data);
    },
    [consumoApi]
  );

  const consultarHorariosEmpleado = useCallback(
    async (
      claveEmpleado: string,
      fechaInicio: string,
      fechaFin: string
    ): Promise<IHorarioEmpleado[]> => {
      const { data } = await consumoApi.get(
        `${BASE_URL}/sp_api_consultar_horarios_empleado`,
        {
          params: {
            clave_empleado: claveEmpleado,
            fecha_inicio: fechaInicio,
            fecha_fin: fechaFin,
          },
        }
      );
      return normalizarLista<IHorarioEmpleado>(data);
    },
    [consumoApi]
  );

  const asignarHorarioDia = useCallback(
    async (
      body: IAsignarHorarioDiaRequest
    ): Promise<IAsignarHorarioDiaResponse | null> => {
      const { data } = await consumoApi.post(
        `${BASE_URL}/sp_api_asignar_horario_dia`,
        body
      );
      return normalizarObjeto<IAsignarHorarioDiaResponse>(data);
    },
    [consumoApi]
  );

  const proyectarHorarios = useCallback(
    async (
      body: IProyectarHorariosRequest
    ): Promise<IProyectarHorariosResponse | null> => {
      const { data } = await consumoApi.post(
        `${BASE_URL}/sp_api_proyectar_horarios`,
        body,
        { timeout: 300000 }
      );
      return normalizarObjeto<IProyectarHorariosResponse>(data);
    },
    [consumoApi]
  );

  const consultarIncidenciasDia = useCallback(
    async (params: IConsultarIncidenciasParams): Promise<IIncidenciaDia[]> => {
      const { data } = await consumoApi.get(
        `${BASE_URL}/sp_api_consultar_incidencias_dia`,
        { params: limpiarParams({ ...params }) }
      );
      return normalizarLista<IIncidenciaDia>(data);
    },
    [consumoApi]
  );

  const consultarAsistencias = useCallback(
    async (
      params: IConsultarAsistenciasParams
    ): Promise<IAsistenciaValidada[]> => {
      const { data } = await consumoApi.get(
        `${BASE_URL}/sp_api_consultar_asistencias`,
        { params: limpiarParams({ ...params }) }
      );
      return normalizarLista<IAsistenciaValidada>(data);
    },
    [consumoApi]
  );

  const consultarBitacoraCruda = useCallback(
    async (params: IConsultarBitacoraParams): Promise<IBitacoraCruda[]> => {
      const { data } = await consumoApi.get(
        `${BASE_URL}/sp_api_consultar_bitacora_cruda`,
        { params: limpiarParams({ ...params }) }
      );
      return normalizarLista<IBitacoraCruda>(data);
    },
    [consumoApi]
  );

  const insertarBitacoraManual = useCallback(
    async (
      body: IInsertarBitacoraManualRequest
    ): Promise<IInsertarBitacoraManualResponse | null> => {
      const { data } = await consumoApi.post(
        `${BASE_URL}/sp_api_insertar_bitacora_manual`,
        body
      );
      return normalizarObjeto<IInsertarBitacoraManualResponse>(data);
    },
    [consumoApi]
  );

  const consultarEmpleados = useCallback(async (): Promise<
    IEmpleadoAsistencia[]
  > => {
    const { data } = await consumoApi.get<ITrabajadorApiRow[]>(
      "/api/CatTrabajadores/sp_bw_cat_nomina_trabajadores_sel",
      { params: { clave_trabajador: 0 } }
    );
    if (!Array.isArray(data)) return [];
    return data
      .map((item) => ({
        claveEmpleado: String(item.clave_empleado ?? "").trim(),
        nombreCompleto: [
          item.nombre,
          item.apellido_paterno,
          item.apellido_materno,
        ]
          .filter((parte) => parte && String(parte).trim())
          .map((parte) => String(parte).trim())
          .join(" "),
      }))
      .filter((item) => item.claveEmpleado.length > 0)
      .sort((a, b) => a.claveEmpleado.localeCompare(b.claveEmpleado));
  }, [consumoApi]);

  return {
    consultarCatalogoHorarios,
    consultarSucursales,
    consultarDepartamentos,
    consultarEmpleados,
    registrarChecador,
    consultarHorariosEmpleado,
    asignarHorarioDia,
    proyectarHorarios,
    consultarIncidenciasDia,
    consultarAsistencias,
    consultarBitacoraCruda,
    insertarBitacoraManual,
  };
};

export default useAsistencia;
