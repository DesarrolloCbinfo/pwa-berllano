export interface IHorarioCatalogo {
  claveHorario: number;
  descripcion: string;
  horaEntrada1: string;
  horaSalida1: string;
  horaEntrada2: string | null;
  horaSalida2: string | null;
  esDescanso: boolean;
}

export interface ISucursalAsistencia {
  claveCia: number;
  nombreCia: string;
  claveSucursal: number;
  nombreSucursal: string;
  direccion: string;
  esBodega: boolean;
  esRuta: boolean;
  esNocturna: boolean;
  enLinea: boolean;
}

export interface IDepartamentoAsistencia {
  claveDepartamento: number;
  descripcionDepartamento: string;
}

export interface IRegistrarChecadorRequest {
  claveEmpleado: string;
  sucursal: number;
}

export interface IRegistrarChecadorResponse {
  claveEmpleado: string;
  nombreCompleto: string;
  sucursal: number;
  mensaje: string;
  fechaRegistro: string;
  esEntrada: boolean;
  esSalida: boolean;
  exito: boolean;
}

export interface IHorarioEmpleado {
  claveEmpleado: string;
  fecha: string;
  claveHorario: number;
  descripcionHorario: string;
  horaEntrada: string;
  horaSalida: string;
  sucursalAsignada: number;
  usuarioAsigno: string;
}

export interface IAsignarHorarioDiaRequest {
  claveEmpleado: string;
  fecha: string;
  claveHorario: number;
  sucursal: number;
  usuario: string;
}

export interface IAsignarHorarioDiaResponse {
  claveEmpleado: string;
  fecha: string;
  claveHorario: number;
  sucursal: number;
  exito: boolean;
}

export interface IProyectarHorariosRequest {
  empleado: string;
  f1: string;
  f2: string;
}

export interface IProyectarHorariosResponse {
  claveEmpleado: string;
  diasProgramados: number;
  fechaInicio: string;
  fechaFin: string;
  exito: boolean;
}

export type EstatusDia = "ASISTENCIA" | "RETARDO" | "DESCANSO" | "FALTA";

export interface IIncidenciaDia {
  fecha: string;
  claveEmpleado: string;
  nombreCompleto: string;
  claveDepartamento: number;
  departamento: string;
  claveSucursal: number;
  nombreSucursal: string;
  claveHorario: number;
  descripcionTurno: string;
  turnoEntrada: string;
  turnoSalida: string;
  primeraChecadaEntrada: string | null;
  estatusDia: EstatusDia;
}

export interface IAsistenciaValidada {
  fecha: string;
  claveEmpleado: string;
  nombreCompleto: string;
  sucursal: number;
  turnoEntrada: string;
  turnoSalida: string;
  horaChecadaEntrada: string;
  asistencia: number;
  tuvoRetardo: number;
}

export interface IBitacoraCruda {
  fechaHoraChecada: string;
  fechaCorta: string;
  claveEmpleado: string;
  nombreCompleto: string;
  claveDepartamento: number;
  departamento: string;
  claveSucursal: number;
  nombreSucursal: string;
  esEntrada: boolean;
  esSalida: boolean;
  tipoMovimiento: string;
}

export interface IInsertarBitacoraManualRequest {
  claveEmpleado: string;
  sucursal: number;
  fechaHora: string;
  esEntrada: boolean;
}

export interface IInsertarBitacoraManualResponse {
  claveEmpleado: string;
  sucursal: number;
  fechaRegistrada: string;
  esEntrada: boolean;
  esSalida: boolean;
  exito: boolean;
}

export interface IEmpleadoAsistencia {
  claveEmpleado: string;
  nombreCompleto: string;
}

export interface IConsultarIncidenciasParams {
  fecha_inicio: string;
  fecha_fin: string;
  clave_empleado?: string;
  sucursal?: number;
  clave_departamento?: number;
}

export interface IConsultarAsistenciasParams {
  fecha_inicio: string;
  fecha_fin: string;
  clave_empleado?: string;
  sucursal?: number;
}

export interface IConsultarBitacoraParams {
  fecha_inicio: string;
  fecha_fin: string;
  clave_empleado?: string;
  sucursal?: number;
  clave_departamento?: number;
}
