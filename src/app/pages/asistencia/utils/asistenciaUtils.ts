import axios from "axios";
import * as XLSX from "xlsx";
import type { EstatusDia } from "../interfaces/asistencia";

const DIAS_SEMANA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export const toDateOnly = (value: string | null | undefined): string => {
  if (!value) return "";
  return value.slice(0, 10);
};

export const toDateTimeSeconds = (value: string): string => {
  if (!value) return "";
  if (value.length === 16) return `${value}:00`;
  return value.slice(0, 19);
};

export const formatDateOnly = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const todayDateOnly = (): string => formatDateOnly(new Date());

export const parseDateOnly = (value: string): Date => {
  const [year, month, day] = toDateOnly(value).split("-").map(Number);
  return new Date(year || 1970, (month || 1) - 1, day || 1);
};

export const getWeekRange = (
  date: Date
): { f1: string; f2: string; dias: string[] } => {
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayOfWeek = base.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(base);
  monday.setDate(base.getDate() + diffToMonday);

  const dias: string[] = [];
  for (let i = 0; i < 7; i++) {
    const current = new Date(monday);
    current.setDate(monday.getDate() + i);
    dias.push(formatDateOnly(current));
  }
  return { f1: dias[0], f2: dias[6], dias };
};

export const nombreDiaSemana = (fecha: string): string =>
  DIAS_SEMANA[parseDateOnly(fecha).getDay()] ?? "";

export const formatFechaCorta = (value: string | null | undefined): string => {
  const dateOnly = toDateOnly(value);
  if (!dateOnly) return "";
  const [year, month, day] = dateOnly.split("-");
  return `${day}/${month}/${year}`;
};

export const formatHora = (value: string | null | undefined): string => {
  if (!value) return "";
  const match = value.match(/(\d{2}):(\d{2})/);
  if (match) return `${match[1]}:${match[2]}`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes()
  ).padStart(2, "0")}`;
};

export const formatFechaHora = (value: string | null | undefined): string => {
  if (!value) return "";
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/
  );
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("es-MX");
};

export const ESTATUS_DIA_ESTILO: Record<
  EstatusDia,
  { bg: string; color: string; label: string }
> = {
  ASISTENCIA: { bg: "#E8F5E9", color: "#2E7D32", label: "ASISTENCIA" },
  RETARDO: { bg: "#FFF3E0", color: "#E65100", label: "RETARDO" },
  FALTA: { bg: "#FFEBEE", color: "#C62828", label: "FALTA" },
  DESCANSO: { bg: "#ECEFF1", color: "#455A64", label: "DESCANSO" },
};

export const getEstatusDiaEstilo = (
  estatus: string
): { bg: string; color: string; label: string } =>
  ESTATUS_DIA_ESTILO[estatus as EstatusDia] ?? {
    bg: "#ECEFF1",
    color: "#455A64",
    label: estatus,
  };

export const getApiErrorMessage = (
  error: unknown,
  fallback: string
): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { mensaje?: string; message?: string; error?: string }
      | undefined;
    const message = data?.mensaje ?? data?.message ?? data?.error;
    if (typeof message === "string" && message.trim()) return message;
    if (error.code === "ECONNABORTED") {
      return "Tiempo de espera agotado. Intenta de nuevo.";
    }
    if (!error.response) {
      return "No se pudo conectar con el servidor.";
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};

export const exportarAExcel = (
  rows: Record<string, unknown>[],
  filename: string,
  sheetName = "Datos"
): void => {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  const finalName = filename.toLowerCase().endsWith(".xlsx")
    ? filename
    : `${filename}.xlsx`;
  XLSX.writeFile(workbook, finalName);
};
