import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  CheckCircleOutline,
  ErrorOutline,
  Fingerprint,
  WarningAmberOutlined,
} from "@mui/icons-material";
import { useQuery } from "@tanstack/react-query";
import { useSessionContext } from "../../../../context/SessionProvider";
import { useWorkerStore } from "../../../../context/useWorkerStore";
import useConsumoWorker from "../../../../hooks/useConsumoWorker";
import SelectorRecursosWorkerModal from "../../../../components/POS/SelectorRecursosWorkerModal";
import useAsistencia from "../hooks/useAsistencia";
import SucursalSelect from "../components/SucursalSelect";
import {
  formatFechaHora,
  getApiErrorMessage,
} from "../utils/asistenciaUtils";

const STORAGE_SUCURSAL_KEY = "asistencia_terminal_sucursal";
const AUTO_LIMPIEZA_MS = 4000;

type TipoResultado = "verde" | "ambar" | "rojo";

interface IResultadoChecador {
  tipo: TipoResultado;
  nombreCompleto?: string;
  movimiento?: string;
  fechaRegistro?: string;
  mensaje: string;
}

const ESTILO_RESULTADO: Record<
  TipoResultado,
  { bg: string; border: string; color: string }
> = {
  verde: { bg: "#E8F5E9", border: "#2E7D32", color: "#1B5E20" },
  ambar: { bg: "#FFF3E0", border: "#ED6C02", color: "#E65100" },
  rojo: { bg: "#FFEBEE", border: "#C62828", color: "#B71C1C" },
};

const leerSucursalGuardada = (): number | "" => {
  const stored = localStorage.getItem(STORAGE_SUCURSAL_KEY);
  if (!stored) return "";
  const parsed = Number(stored);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : "";
};

export default function ChecadorPage() {
  const { session } = useSessionContext();
  const { consultarSucursales, registrarChecador } = useAsistencia();
  const { identificarHuellaWorker } = useConsumoWorker();
  const sincronizarContextoWorker = useWorkerStore((s) => s.sincronizarContexto);

  const idEmpresa = Number(session?.cia || session?.idCia || 0);

  const [sucursalSeleccionada, setSucursalSeleccionada] = useState<number | "">(
    leerSucursalGuardada
  );
  const [claveEmpleado, setClaveEmpleado] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [identificando, setIdentificando] = useState(false);
  const [resultado, setResultado] = useState<IResultadoChecador | null>(null);
  const [ahora, setAhora] = useState(new Date());

  const inputRef = useRef<HTMLInputElement | null>(null);
  const limpiezaRef = useRef<number | null>(null);

  const { data: sucursales = [], isFetching: cargandoSucursales } = useQuery({
    queryKey: ["asistencia-sucursales", idEmpresa],
    queryFn: () => consultarSucursales(idEmpresa ? { cia: idEmpresa } : undefined),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    const timer = window.setInterval(() => setAhora(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (sucursales.length === 0) return;
    if (
      sucursalSeleccionada !== "" &&
      sucursales.some((s) => s.claveSucursal === sucursalSeleccionada)
    ) {
      return;
    }
    const preferida =
      sucursales.find((s) => s.claveSucursal === session?.sucursal) ??
      sucursales[0];
    if (preferida) {
      setSucursalSeleccionada(preferida.claveSucursal);
      localStorage.setItem(
        STORAGE_SUCURSAL_KEY,
        String(preferida.claveSucursal)
      );
    }
  }, [sucursales, sucursalSeleccionada, session?.sucursal]);

  useEffect(() => {
    if (idEmpresa && sucursalSeleccionada !== "") {
      sincronizarContextoWorker(idEmpresa, sucursalSeleccionada);
    }
  }, [idEmpresa, sucursalSeleccionada, sincronizarContextoWorker]);

  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      if (limpiezaRef.current !== null) {
        window.clearTimeout(limpiezaRef.current);
      }
    };
  }, []);

  const enfocarInput = useCallback(() => {
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const mostrarResultado = useCallback(
    (nuevo: IResultadoChecador) => {
      setResultado(nuevo);
      if (limpiezaRef.current !== null) {
        window.clearTimeout(limpiezaRef.current);
      }
      limpiezaRef.current = window.setTimeout(() => {
        setResultado(null);
        limpiezaRef.current = null;
        enfocarInput();
      }, AUTO_LIMPIEZA_MS);
    },
    [enfocarInput]
  );

  const handleSucursalChange = (claveSucursal: number | "") => {
    if (claveSucursal === "") return;
    setSucursalSeleccionada(claveSucursal);
    localStorage.setItem(STORAGE_SUCURSAL_KEY, String(claveSucursal));
    enfocarInput();
  };

  const registrarChecada = useCallback(
    async (clave: string) => {
      if (enviando) return;
      if (sucursalSeleccionada === "") {
        mostrarResultado({
          tipo: "rojo",
          mensaje: "Selecciona la sucursal de la terminal antes de checar.",
        });
        return;
      }
      setEnviando(true);
      try {
        const respuesta = await registrarChecador({
          claveEmpleado: clave,
          sucursal: sucursalSeleccionada,
        });
        if (!respuesta) {
          mostrarResultado({
            tipo: "rojo",
            mensaje: "Empleado no encontrado o sin registro de checada.",
          });
          return;
        }
        if (!respuesta.exito) {
          mostrarResultado({
            tipo: "rojo",
            nombreCompleto: respuesta.nombreCompleto || undefined,
            mensaje:
              respuesta.mensaje || "No se pudo registrar la checada.",
          });
          return;
        }
        const tipo: TipoResultado = respuesta.mensaje
          ?.toUpperCase()
          .includes("RETARDO")
          ? "ambar"
          : "verde";
        mostrarResultado({
          tipo,
          nombreCompleto: respuesta.nombreCompleto || undefined,
          movimiento: respuesta.esEntrada ? "ENTRADA" : "SALIDA",
          fechaRegistro: respuesta.fechaRegistro || undefined,
          mensaje: respuesta.mensaje || "Checada registrada.",
        });
      } catch (error) {
        mostrarResultado({
          tipo: "rojo",
          mensaje: getApiErrorMessage(
            error,
            "No se pudo registrar la checada. Intenta de nuevo."
          ),
        });
      } finally {
        setEnviando(false);
        enfocarInput();
      }
    },
    [
      enviando,
      enfocarInput,
      mostrarResultado,
      registrarChecador,
      sucursalSeleccionada,
    ]
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const clave = claveEmpleado.trim();
    if (!clave) {
      mostrarResultado({
        tipo: "rojo",
        mensaje: "Ingresa o escanea la clave del empleado.",
      });
      enfocarInput();
      return;
    }
    await registrarChecada(clave);
    setClaveEmpleado("");
  };

  const handleIdentificarHuella = async () => {
    if (enviando || identificando) return;
    setIdentificando(true);
    try {
      const clave = await identificarHuellaWorker({ silenciarErrores: true });
      if (!clave) {
        mostrarResultado({
          tipo: "rojo",
          mensaje: "Huella no identificada en el padrón.",
        });
        return;
      }
      await registrarChecada(String(clave));
    } finally {
      setIdentificando(false);
      enfocarInput();
    }
  };

  const estilo = resultado ? ESTILO_RESULTADO[resultado.tipo] : null;
  const ocupado = enviando || identificando;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        py: 2,
        position: "relative",
        zIndex: 1,
      }}
    >
      <Box sx={{ width: "100%", maxWidth: 720 }}>
        <Typography
          variant="h5"
          sx={{ color: "#1a365d", fontWeight: 700, mb: 2 }}
        >
          Terminal de Checador
        </Typography>

        <Paper
          elevation={3}
          sx={{ p: 3, borderRadius: "16px", bgcolor: "#fff" }}
        >
          <Stack spacing={3}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              alignItems={{ xs: "stretch", sm: "center" }}
              justifyContent="space-between"
            >
              <SucursalSelect
                sucursales={sucursales}
                value={sucursalSeleccionada}
                onChange={handleSucursalChange}
                loading={cargandoSucursales}
                label="Sucursal de la terminal"
                sx={{ maxWidth: 380 }}
              />
              <Box sx={{ textAlign: { xs: "left", sm: "right" } }}>
                <Typography
                  variant="h4"
                  sx={{
                    fontFamily: '"Playfair Display", Georgia, serif',
                    fontWeight: 700,
                    color: "#1a365d",
                    lineHeight: 1.1,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {ahora.toLocaleTimeString("es-MX", { hour12: false })}
                </Typography>
                <Typography variant="body2" sx={{ color: "#666" }}>
                  {ahora.toLocaleDateString("es-MX", {
                    weekday: "long",
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                </Typography>
              </Box>
            </Stack>

            <Box component="form" onSubmit={handleSubmit}>
              <Stack spacing={2}>
                <TextField
                  inputRef={inputRef}
                  autoFocus
                  fullWidth
                  label="Clave de empleado"
                  placeholder="Escanea o captura la clave y presiona Enter"
                  value={claveEmpleado}
                  onChange={(event) => setClaveEmpleado(event.target.value)}
                  disabled={ocupado}
                  autoComplete="off"
                  sx={{
                    "& .MuiInputBase-input": {
                      fontSize: "1.5rem",
                      fontWeight: 600,
                      letterSpacing: "0.05em",
                      py: 1.75,
                    },
                    "& .MuiOutlinedInput-root": {
                      borderRadius: "12px",
                    },
                  }}
                />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={ocupado}
                    sx={{
                      py: 1.4,
                      px: 3,
                      borderRadius: "10px",
                      bgcolor: "#1a365d",
                      textTransform: "none",
                      fontWeight: 600,
                      flex: 1,
                    }}
                  >
                    {enviando ? "Registrando..." : "Registrar checada"}
                  </Button>
                  <Button
                    type="button"
                    variant="outlined"
                    onClick={handleIdentificarHuella}
                    disabled={ocupado}
                    startIcon={
                      identificando ? (
                        <CircularProgress size={18} color="inherit" />
                      ) : (
                        <Fingerprint />
                      )
                    }
                    sx={{
                      py: 1.4,
                      px: 3,
                      borderRadius: "10px",
                      borderColor: "#1a365d",
                      color: "#1a365d",
                      textTransform: "none",
                      fontWeight: 600,
                      flex: 1,
                      "&:hover": {
                        borderColor: "#1a365d",
                        bgcolor: "rgba(26, 54, 93, 0.05)",
                      },
                    }}
                  >
                    {identificando
                      ? "Identificando huella..."
                      : "Identificar con huella"}
                  </Button>
                </Stack>
              </Stack>
            </Box>

            {resultado && estilo ? (
              <Alert
                severity={
                  resultado.tipo === "verde"
                    ? "success"
                    : resultado.tipo === "ambar"
                      ? "warning"
                      : "error"
                }
                icon={
                  resultado.tipo === "verde" ? (
                    <CheckCircleOutline />
                  ) : resultado.tipo === "ambar" ? (
                    <WarningAmberOutlined />
                  ) : (
                    <ErrorOutline />
                  )
                }
                sx={{
                  borderRadius: "12px",
                  bgcolor: estilo.bg,
                  color: estilo.color,
                  border: `1.5px solid ${estilo.border}`,
                  alignItems: "flex-start",
                  "& .MuiAlert-icon": { color: estilo.color },
                  "& .MuiAlert-message": { width: "100%" },
                }}
              >
                <Stack spacing={0.5}>
                  {resultado.nombreCompleto ? (
                    <Typography variant="subtitle1" fontWeight={700}>
                      {resultado.nombreCompleto}
                    </Typography>
                  ) : null}
                  <Stack
                    direction="row"
                    spacing={1.5}
                    flexWrap="wrap"
                    alignItems="center"
                  >
                    {resultado.movimiento ? (
                      <Typography variant="body2" fontWeight={700}>
                        {resultado.movimiento}
                      </Typography>
                    ) : null}
                    {resultado.fechaRegistro ? (
                      <Typography variant="body2">
                        {formatFechaHora(resultado.fechaRegistro)}
                      </Typography>
                    ) : null}
                  </Stack>
                  <Typography variant="body2" fontWeight={600}>
                    {resultado.mensaje}
                  </Typography>
                </Stack>
              </Alert>
            ) : null}
          </Stack>
        </Paper>
      </Box>

      <SelectorRecursosWorkerModal />
    </Box>
  );
}
