import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  ArrowBack,
  ArrowForward,
  CheckCircleOutline,
  ErrorOutline,
  Save,
  Update,
} from "@mui/icons-material";
import { useQuery } from "@tanstack/react-query";
import Swal from "sweetalert2";
import { useSessionContext } from "../../../../context/SessionProvider";
import useAsistencia from "../hooks/useAsistencia";
import EmpleadoSelector from "../components/EmpleadoSelector";
import SucursalSelect from "../components/SucursalSelect";
import type { IEmpleadoAsistencia } from "../interfaces/asistencia";
import {
  formatFechaCorta,
  formatHora,
  getApiErrorMessage,
  getWeekRange,
  nombreDiaSemana,
  toDateOnly,
} from "../utils/asistenciaUtils";

interface IDiaHorario {
  fecha: string;
  claveHorario: number | "";
  sucursal: number | "";
  estado: "idle" | "guardando" | "guardado" | "error";
  error?: string;
}

const crearDiasVacios = (
  fechas: string[],
  sucursalDefault: number | ""
): IDiaHorario[] =>
  fechas.map((fecha) => ({
    fecha,
    claveHorario: "",
    sucursal: sucursalDefault,
    estado: "idle",
  }));

const sumarDias = (fecha: Date, dias: number): Date => {
  const nueva = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  nueva.setDate(nueva.getDate() + dias);
  return nueva;
};

export default function HorariosPage() {
  const { session } = useSessionContext();
  const {
    consultarCatalogoHorarios,
    consultarSucursales,
    consultarHorariosEmpleado,
    asignarHorarioDia,
    proyectarHorarios,
  } = useAsistencia();

  const idEmpresa = Number(session?.cia || session?.idCia || 0);

  const [empleado, setEmpleado] = useState<IEmpleadoAsistencia | null>(null);
  const [semanaBase, setSemanaBase] = useState<Date>(() => new Date());
  const [dias, setDias] = useState<IDiaHorario[]>([]);
  const [guardandoSemana, setGuardandoSemana] = useState(false);
  const [proyectando, setProyectando] = useState(false);

  const { f1, f2, dias: fechasSemana } = useMemo(
    () => getWeekRange(semanaBase),
    [semanaBase]
  );

  const { data: catalogoHorarios = [], isFetching: cargandoHorarios } =
    useQuery({
      queryKey: ["asistencia-catalogo-horarios"],
      queryFn: consultarCatalogoHorarios,
      staleTime: 5 * 60_000,
    });

  const { data: sucursales = [], isFetching: cargandoSucursales } = useQuery({
    queryKey: ["asistencia-sucursales", idEmpresa],
    queryFn: () =>
      consultarSucursales(idEmpresa ? { cia: idEmpresa } : undefined),
    staleTime: 5 * 60_000,
  });

  const sucursalDefault = useMemo<number | "">(() => {
    if (sucursales.length === 0) return "";
    const deSesion = sucursales.find(
      (s) => s.claveSucursal === session?.sucursal
    );
    return deSesion?.claveSucursal ?? sucursales[0].claveSucursal;
  }, [sucursales, session?.sucursal]);

  const claveEmpleadoSeleccionado = empleado?.claveEmpleado ?? "";

  const {
    data: horariosEmpleado,
    isFetching: cargandoAsignados,
  } = useQuery({
    queryKey: [
      "asistencia-horarios-empleado",
      claveEmpleadoSeleccionado,
      f1,
      f2,
    ],
    queryFn: () => consultarHorariosEmpleado(claveEmpleadoSeleccionado, f1, f2),
    enabled: Boolean(claveEmpleadoSeleccionado),
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!claveEmpleadoSeleccionado || !horariosEmpleado) {
      setDias(crearDiasVacios(fechasSemana, sucursalDefault));
      return;
    }
    const mapa = new Map(
      horariosEmpleado.map((horario) => [toDateOnly(horario.fecha), horario])
    );
    setDias(
      fechasSemana.map((fecha) => {
        const asignado = mapa.get(fecha);
        return {
          fecha,
          claveHorario: asignado ? asignado.claveHorario : "",
          sucursal: asignado
            ? asignado.sucursalAsignada
            : sucursalDefault,
          estado: "idle",
        };
      })
    );
  }, [
    claveEmpleadoSeleccionado,
    horariosEmpleado,
    fechasSemana,
    sucursalDefault,
  ]);

  const actualizarDia = (fecha: string, cambios: Partial<IDiaHorario>) => {
    setDias((prev) =>
      prev.map((dia) => (dia.fecha === fecha ? { ...dia, ...cambios } : dia))
    );
  };

  const guardarDia = async (
    fecha: string,
    claveHorario: number,
    sucursal: number
  ): Promise<boolean> => {
    if (!claveEmpleadoSeleccionado) return false;
    actualizarDia(fecha, { estado: "guardando", error: undefined });
    try {
      const respuesta = await asignarHorarioDia({
        claveEmpleado: claveEmpleadoSeleccionado,
        fecha,
        claveHorario,
        sucursal,
        usuario: session?.claveEmpleado ?? "",
      });
      if (!respuesta || !respuesta.exito) {
        throw new Error("El servidor rechazó la asignación del horario.");
      }
      actualizarDia(fecha, { estado: "guardado" });
      return true;
    } catch (error) {
      const mensaje = getApiErrorMessage(
        error,
        "No se pudo guardar el horario del día."
      );
      actualizarDia(fecha, { estado: "error", error: mensaje });
      return false;
    }
  };

  const handleCambiarTurno = async (fecha: string, claveHorario: number) => {
    const dia = dias.find((item) => item.fecha === fecha);
    const sucursal =
      dia && dia.sucursal !== "" ? dia.sucursal : sucursalDefault;
    actualizarDia(fecha, { claveHorario, sucursal });
    if (sucursal === "") return;
    await guardarDia(fecha, claveHorario, sucursal);
  };

  const handleCambiarSucursal = async (fecha: string, sucursal: number) => {
    const dia = dias.find((item) => item.fecha === fecha);
    actualizarDia(fecha, { sucursal });
    if (!dia || dia.claveHorario === "" || !claveEmpleadoSeleccionado) return;
    await guardarDia(fecha, dia.claveHorario, sucursal);
  };

  const guardarSemanaCompleta = async (): Promise<{
    exitosos: number;
    total: number;
  }> => {
    const configurados = dias.filter((dia) => dia.claveHorario !== "");
    setGuardandoSemana(true);
    let exitosos = 0;
    try {
      for (const dia of configurados) {
        const sucursal =
          dia.sucursal !== "" ? dia.sucursal : sucursalDefault;
        if (sucursal === "" || dia.claveHorario === "") continue;
        const ok = await guardarDia(
          dia.fecha,
          dia.claveHorario,
          sucursal
        );
        if (ok) exitosos += 1;
      }
    } finally {
      setGuardandoSemana(false);
    }
    return {
      exitosos,
      total: configurados.filter((dia) => {
        const sucursal =
          dia.sucursal !== "" ? dia.sucursal : sucursalDefault;
        return sucursal !== "" && dia.claveHorario !== "";
      }).length,
    };
  };

  const handleGuardarSemana = async () => {
    if (!empleado) {
      Swal.fire({
        icon: "warning",
        title: "Sin empleado",
        text: "Selecciona un empleado antes de guardar la semana.",
      });
      return;
    }
    const configurados = dias.filter((dia) => dia.claveHorario !== "");
    if (configurados.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Semana vacía",
        text: "Selecciona al menos un turno antes de guardar la semana.",
      });
      return;
    }
    const { exitosos, total } = await guardarSemanaCompleta();
    if (total === 0) {
      Swal.fire({
        icon: "warning",
        title: "Semana vacía",
        text: "Selecciona la sucursal de los días configurados antes de guardar.",
      });
      return;
    }
    if (exitosos === total) {
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: `Semana guardada (${exitosos} días)`,
        showConfirmButton: false,
        timer: 2500,
      });
    } else {
      Swal.fire({
        icon: "warning",
        title: "Guardado incompleto",
        text: `Se guardaron ${exitosos} de ${total} días. Revisa los días con error.`,
      });
    }
  };

  const handleProyectar = async () => {
    if (!empleado) {
      Swal.fire({
        icon: "warning",
        title: "Sin empleado",
        text: "Selecciona un empleado antes de proyectar sus horarios.",
      });
      return;
    }
    const configurados = dias.filter((dia) => dia.claveHorario !== "");
    if (configurados.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Semana vacía",
        text: "Configura y guarda al menos un turno en la semana base antes de proyectar.",
      });
      return;
    }
    const confirmacion = await Swal.fire({
      icon: "question",
      title: "Proyectar 6 meses",
      html: `Se guardará la semana del <b>${formatFechaCorta(f1)}</b> al <b>${formatFechaCorta(f2)}</b> y se replicará para <b>${empleado.nombreCompleto || empleado.claveEmpleado}</b> hacia los próximos 180 días.<br/><br/>Los horarios futuros del empleado después del <b>${formatFechaCorta(f2)}</b> serán reemplazados.`,
      showCancelButton: true,
      confirmButtonText: "Proyectar",
      cancelButtonText: "Cancelar",
    });
    if (!confirmacion.isConfirmed) return;

    setProyectando(true);
    try {
      const { exitosos, total } = await guardarSemanaCompleta();
      if (total === 0) {
        Swal.fire({
          icon: "warning",
          title: "Semana vacía",
          text: "Selecciona la sucursal de los días configurados antes de proyectar.",
        });
        return;
      }
      if (exitosos < total) {
        Swal.fire({
          icon: "warning",
          title: "No se proyectó",
          text: `No se pudieron guardar ${total - exitosos} de ${total} días de la semana base. Corrige los días con error y vuelve a intentar.`,
        });
        return;
      }
      const respuesta = await proyectarHorarios({
        empleado: empleado.claveEmpleado,
        f1,
        f2,
      });
      if (respuesta?.exito) {
        Swal.fire({
          icon: "success",
          title: "Horario proyectado",
          html: `Se programaron <b>${respuesta.diasProgramados}</b> días.<br/>Del <b>${formatFechaCorta(respuesta.fechaInicio)}</b> al <b>${formatFechaCorta(respuesta.fechaFin)}</b>.`,
        });
      } else {
        Swal.fire({
          icon: "warning",
          title: "Proyección no confirmada",
          text: "El servidor no confirmó la proyección de horarios.",
        });
      }
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Error al proyectar",
        text: getApiErrorMessage(
          error,
          "No se pudo proyectar el horario. Intenta de nuevo."
        ),
      });
    } finally {
      setProyectando(false);
    }
  };

  const cargandoDatos =
    cargandoHorarios ||
    cargandoSucursales ||
    (Boolean(claveEmpleadoSeleccionado) && cargandoAsignados);
  const hayDiaGuardando = dias.some((dia) => dia.estado === "guardando");
  const controlesDeshabilitados =
    !empleado || guardandoSemana || proyectando;

  return (
    <Box sx={{ position: "relative", zIndex: 1, py: 1 }}>
      <Typography
        variant="h5"
        sx={{ color: "#1a365d", fontWeight: 700, mb: 2 }}
      >
        Asignación y Proyección de Horarios
      </Typography>

      <Paper elevation={3} sx={{ p: 3, borderRadius: "16px", mb: 2 }}>
        <Stack spacing={2}>
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={2}
            alignItems={{ xs: "stretch", md: "center" }}
          >
            <EmpleadoSelector
              value={empleado}
              onChange={setEmpleado}
              label="Empleado"
              sx={{ flex: 1 }}
            />

            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              justifyContent="space-between"
            >
              <IconButton
                onClick={() => setSemanaBase((prev) => sumarDias(prev, -7))}
                aria-label="Semana anterior"
                sx={{
                  border: "1px solid #e0e0e0",
                  borderRadius: "8px",
                  bgcolor: "#fff",
                }}
              >
                <ArrowBack />
              </IconButton>
              <Box sx={{ textAlign: "center", minWidth: 190 }}>
                <Typography variant="body2" sx={{ color: "#666" }}>
                  Semana base
                </Typography>
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: 700, color: "#1a365d" }}
                >
                  {formatFechaCorta(f1)} - {formatFechaCorta(f2)}
                </Typography>
              </Box>
              <IconButton
                onClick={() => setSemanaBase((prev) => sumarDias(prev, 7))}
                aria-label="Semana siguiente"
                sx={{
                  border: "1px solid #e0e0e0",
                  borderRadius: "8px",
                  bgcolor: "#fff",
                }}
              >
                <ArrowForward />
              </IconButton>
            </Stack>
          </Stack>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            justifyContent="space-between"
            alignItems={{ xs: "stretch", sm: "center" }}
          >
            <Button
              variant="outlined"
              size="small"
              onClick={() => setSemanaBase(new Date())}
              disabled={guardandoSemana || proyectando}
              sx={{
                textTransform: "none",
                borderRadius: "8px",
                borderColor: "#1a365d",
                color: "#1a365d",
                alignSelf: { xs: "flex-start", sm: "center" },
              }}
            >
              Semana actual
            </Button>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <Button
                variant="contained"
                startIcon={
                  guardandoSemana ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <Save />
                  )
                }
                onClick={handleGuardarSemana}
                disabled={
                  controlesDeshabilitados ||
                  hayDiaGuardando ||
                  dias.length === 0
                }
                sx={{
                  textTransform: "none",
                  borderRadius: "8px",
                  bgcolor: "#1a365d",
                  fontWeight: 600,
                  "&:hover": { bgcolor: "#122746" },
                }}
              >
                {guardandoSemana ? "Guardando..." : "Guardar Semana"}
              </Button>
              <Button
                variant="contained"
                color="secondary"
                startIcon={
                  proyectando ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : (
                    <Update />
                  )
                }
                onClick={handleProyectar}
                disabled={controlesDeshabilitados || hayDiaGuardando}
                sx={{
                  textTransform: "none",
                  borderRadius: "8px",
                  fontWeight: 600,
                }}
              >
                {proyectando ? "Proyectando..." : "Proyectar 6 meses"}
              </Button>
            </Stack>
          </Stack>

          {!empleado ? (
            <Alert severity="info" sx={{ borderRadius: "10px" }}>
              Selecciona un empleado para consultar y asignar sus horarios.
            </Alert>
          ) : null}

          {proyectando ? (
            <Alert severity="info" sx={{ borderRadius: "10px" }}>
              La proyección de 180 días puede tardar varios minutos. No cierres
              esta pantalla.
            </Alert>
          ) : null}
        </Stack>
      </Paper>

      <Paper elevation={3} sx={{ p: 2, borderRadius: "16px" }}>
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table size="small" sx={{ minWidth: 780 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, color: "#1a365d" }}>
                  Día
                </TableCell>
                <TableCell sx={{ fontWeight: 700, color: "#1a365d" }}>
                  Turno
                </TableCell>
                <TableCell sx={{ fontWeight: 700, color: "#1a365d" }}>
                  Sucursal
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 700, color: "#1a365d", width: 90 }}
                >
                  Estado
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {dias.map((dia) => {
                const turnoSeleccionado = catalogoHorarios.find(
                  (horario) => horario.claveHorario === dia.claveHorario
                );
                return (
                  <TableRow key={dia.fecha} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {nombreDiaSemana(dia.fecha)}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#666" }}>
                        {formatFechaCorta(dia.fecha)}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ minWidth: 290 }}>
                      <FormControl fullWidth size="small" disabled={controlesDeshabilitados}>
                        <InputLabel shrink={false} sx={{ display: "none" }}>
                          Turno
                        </InputLabel>
                        <Select
                          value={
                            dia.claveHorario === "" ? "" : dia.claveHorario
                          }
                          displayEmpty
                          onChange={(event) =>
                            handleCambiarTurno(
                              dia.fecha,
                              Number(event.target.value)
                            )
                          }
                          sx={{
                            borderRadius: "8px",
                            bgcolor:
                              turnoSeleccionado?.esDescanso
                                ? "#ECEFF1"
                                : "#fff",
                          }}
                          renderValue={(selected) => {
                            const selectedValue = selected as number | "";
                            if (selectedValue === "") {
                              return (
                                <Typography
                                  variant="body2"
                                  sx={{ color: "#999" }}
                                >
                                  Selecciona turno
                                </Typography>
                              );
                            }
                            const horario = catalogoHorarios.find(
                              (item) => item.claveHorario === selectedValue
                            );
                            if (!horario) return String(selectedValue);
                            return (
                              <Stack
                                direction="row"
                                spacing={1}
                                alignItems="center"
                              >
                                <Typography variant="body2" fontWeight={600}>
                                  {horario.descripcion}
                                </Typography>
                                {!horario.esDescanso ? (
                                  <Typography
                                    variant="caption"
                                    sx={{ color: "#666" }}
                                  >
                                    {formatHora(horario.horaEntrada1)} -{" "}
                                    {formatHora(horario.horaSalida1)}
                                  </Typography>
                                ) : null}
                              </Stack>
                            );
                          }}
                        >
                          <MenuItem value="" disabled>
                            Selecciona turno
                          </MenuItem>
                          {catalogoHorarios.map((horario) => (
                            <MenuItem
                              key={horario.claveHorario}
                              value={horario.claveHorario}
                              sx={{
                                fontWeight: horario.esDescanso ? 700 : 400,
                                bgcolor: horario.esDescanso
                                  ? "#ECEFF1"
                                  : undefined,
                                color: horario.esDescanso
                                  ? "#455A64"
                                  : undefined,
                              }}
                            >
                              {horario.descripcion}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </TableCell>
                    <TableCell sx={{ minWidth: 230 }}>
                      <SucursalSelect
                        sucursales={sucursales}
                        value={dia.sucursal}
                        onChange={(clave) => {
                          if (clave !== "") {
                            handleCambiarSucursal(dia.fecha, clave);
                          }
                        }}
                        disabled={controlesDeshabilitados}
                        loading={cargandoSucursales}
                        label="Sucursal"
                      />
                    </TableCell>
                    <TableCell align="center">
                      {dia.estado === "guardando" ? (
                        <CircularProgress size={18} />
                      ) : dia.estado === "guardado" ? (
                        <Tooltip title="Guardado">
                          <CheckCircleOutline
                            sx={{ color: "#2E7D32" }}
                            fontSize="small"
                          />
                        </Tooltip>
                      ) : dia.estado === "error" ? (
                        <Tooltip title={dia.error ?? "Error al guardar"}>
                          <ErrorOutline
                            sx={{ color: "#C62828" }}
                            fontSize="small"
                          />
                        </Tooltip>
                      ) : (
                        <Typography variant="caption" sx={{ color: "#aaa" }}>
                          —
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
        {cargandoDatos ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
            <CircularProgress size={22} />
          </Box>
        ) : null}
      </Paper>
    </Box>
  );
}
