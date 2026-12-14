import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Add, Refresh } from "@mui/icons-material";
import {
  DataGrid,
  type GridColDef,
  type GridPaginationModel,
  type GridRenderCellParams,
} from "@mui/x-data-grid";
import { useQuery } from "@tanstack/react-query";
import Swal from "sweetalert2";
import { useSessionContext } from "../../../../context/SessionProvider";
import useAsistencia from "../hooks/useAsistencia";
import EmpleadoSelector from "../components/EmpleadoSelector";
import SucursalSelect from "../components/SucursalSelect";
import type {
  IBitacoraCruda,
  IEmpleadoAsistencia,
} from "../interfaces/asistencia";
import {
  formatDateOnly,
  formatFechaHora,
  getApiErrorMessage,
  toDateTimeSeconds,
  todayDateOnly,
} from "../utils/asistenciaUtils";

interface IBitacoraRow extends IBitacoraCruda {
  id: string;
}

const ahoraLocal = (): string => {
  const now = new Date();
  const horas = String(now.getHours()).padStart(2, "0");
  const minutos = String(now.getMinutes()).padStart(2, "0");
  return `${formatDateOnly(now)}T${horas}:${minutos}`;
};

export default function BitacoraPage() {
  const { session } = useSessionContext();
  const {
    consultarSucursales,
    consultarDepartamentos,
    consultarBitacoraCruda,
    insertarBitacoraManual,
  } = useAsistencia();

  const idEmpresa = Number(session?.cia || session?.idCia || 0);

  const [fechaInicio, setFechaInicio] = useState(todayDateOnly());
  const [fechaFin, setFechaFin] = useState(todayDateOnly());
  const [sucursal, setSucursal] = useState<number | "">(
    session?.sucursal ?? ""
  );
  const [departamento, setDepartamento] = useState<number | "">("");
  const [empleado, setEmpleado] = useState<IEmpleadoAsistencia | null>(null);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 25,
  });

  const [modalAbierto, setModalAbierto] = useState(false);
  const [manualEmpleado, setManualEmpleado] =
    useState<IEmpleadoAsistencia | null>(null);
  const [manualSucursal, setManualSucursal] = useState<number | "">("");
  const [manualFechaHora, setManualFechaHora] = useState(ahoraLocal());
  const [manualEsEntrada, setManualEsEntrada] = useState(true);
  const [guardandoManual, setGuardandoManual] = useState(false);
  const [errorManual, setErrorManual] = useState("");

  const { data: sucursales = [], isFetching: cargandoSucursales } = useQuery({
    queryKey: ["asistencia-sucursales", idEmpresa],
    queryFn: () =>
      consultarSucursales(idEmpresa ? { cia: idEmpresa } : undefined),
    staleTime: 5 * 60_000,
  });

  const { data: departamentos = [] } = useQuery({
    queryKey: ["asistencia-departamentos"],
    queryFn: consultarDepartamentos,
    staleTime: 5 * 60_000,
  });

  const sucursalDefault = useMemo<number | "">(() => {
    if (sucursales.length === 0) return "";
    const deSesion = sucursales.find(
      (item) => item.claveSucursal === session?.sucursal
    );
    return deSesion?.claveSucursal ?? sucursales[0].claveSucursal;
  }, [sucursales, session?.sucursal]);

  useEffect(() => {
    if (sucursales.length === 0) return;
    if (
      sucursal !== "" &&
      !sucursales.some((item) => item.claveSucursal === sucursal)
    ) {
      setSucursal("");
    }
  }, [sucursales, sucursal]);

  useEffect(() => {
    if (!modalAbierto) return;
    if (manualSucursal === "" && sucursalDefault !== "") {
      setManualSucursal(sucursalDefault);
    }
  }, [modalAbierto, manualSucursal, sucursalDefault]);

  const rangoValido = Boolean(
    fechaInicio && fechaFin && fechaInicio <= fechaFin
  );

  const {
    data: bitacora = [],
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      "asistencia-bitacora",
      fechaInicio,
      fechaFin,
      sucursal,
      departamento,
      empleado?.claveEmpleado ?? "",
    ],
    queryFn: () =>
      consultarBitacoraCruda({
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        sucursal: sucursal === "" ? undefined : sucursal,
        clave_departamento:
          departamento === "" ? undefined : departamento,
        clave_empleado: empleado?.claveEmpleado,
      }),
    enabled: rangoValido,
    refetchOnWindowFocus: false,
  });

  const filas = useMemo<IBitacoraRow[]>(
    () =>
      bitacora.map((item, index) => ({
        ...item,
        id: `${item.claveEmpleado}-${item.fechaHoraChecada}-${index}`,
      })),
    [bitacora]
  );

  const columnas = useMemo<GridColDef<IBitacoraRow>[]>(
    () => [
      {
        field: "fechaHoraChecada",
        headerName: "Fecha y hora",
        width: 165,
        valueGetter: (_value, row) => formatFechaHora(row.fechaHoraChecada),
      },
      {
        field: "claveEmpleado",
        headerName: "Clave",
        width: 90,
      },
      {
        field: "nombreCompleto",
        headerName: "Empleado",
        flex: 1,
        minWidth: 200,
      },
      {
        field: "tipoMovimiento",
        headerName: "Movimiento",
        width: 130,
        renderCell: (params: GridRenderCellParams<IBitacoraRow>) => {
          const tipo =
            params.row.tipoMovimiento ||
            (params.row.esEntrada ? "ENTRADA" : "SALIDA");
          const esEntrada = tipo.toUpperCase() === "ENTRADA";
          return (
            <Box
              component="span"
              sx={{
                px: 1.2,
                py: 0.3,
                borderRadius: "999px",
                fontSize: "0.72rem",
                fontWeight: 700,
                bgcolor: esEntrada ? "#E8F5E9" : "#E3F2FD",
                color: esEntrada ? "#2E7D32" : "#1565C0",
                border: `1px solid ${esEntrada ? "#2E7D32" : "#1565C0"}33`,
              }}
            >
              {tipo.toUpperCase()}
            </Box>
          );
        },
      },
      {
        field: "nombreSucursal",
        headerName: "Sucursal",
        flex: 0.8,
        minWidth: 160,
      },
      {
        field: "departamento",
        headerName: "Departamento",
        flex: 0.8,
        minWidth: 160,
      },
    ],
    []
  );

  const abrirModalManual = () => {
    setManualEmpleado(null);
    setManualSucursal(sucursalDefault);
    setManualFechaHora(ahoraLocal());
    setManualEsEntrada(true);
    setErrorManual("");
    setModalAbierto(true);
  };

  const cerrarModalManual = () => {
    if (guardandoManual) return;
    setModalAbierto(false);
  };

  const handleGuardarManual = async () => {
    if (!manualEmpleado) {
      setErrorManual("Selecciona el empleado.");
      return;
    }
    if (manualSucursal === "") {
      setErrorManual("Selecciona la sucursal.");
      return;
    }
    if (!manualFechaHora) {
      setErrorManual("Selecciona la fecha y hora de la checada.");
      return;
    }
    setErrorManual("");
    setGuardandoManual(true);
    try {
      const respuesta = await insertarBitacoraManual({
        claveEmpleado: manualEmpleado.claveEmpleado,
        sucursal: manualSucursal,
        fechaHora: toDateTimeSeconds(manualFechaHora),
        esEntrada: manualEsEntrada,
      });
      if (!respuesta || !respuesta.exito) {
        throw new Error("El servidor no confirmó el registro de la checada.");
      }
      setModalAbierto(false);
      await refetch();
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "Checada manual registrada",
        showConfirmButton: false,
        timer: 2500,
      });
    } catch (err) {
      setErrorManual(
        getApiErrorMessage(err, "No se pudo registrar la checada manual.")
      );
    } finally {
      setGuardandoManual(false);
    }
  };

  const mensajeRango = !fechaInicio || !fechaFin
    ? "Selecciona la fecha de inicio y fin."
    : fechaInicio > fechaFin
      ? "La fecha de inicio no puede ser mayor que la fecha de fin."
      : "";

  return (
    <Box sx={{ position: "relative", zIndex: 1, py: 1 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "center" }}
        spacing={1.5}
        sx={{ mb: 2 }}
      >
        <Typography variant="h5" sx={{ color: "#1a365d", fontWeight: 700 }}>
          Bitácora Cruda y Ajustes Manuales
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={abrirModalManual}
          sx={{
            textTransform: "none",
            borderRadius: "8px",
            bgcolor: "#1a365d",
            fontWeight: 600,
            "&:hover": { bgcolor: "#122746" },
          }}
        >
          Registrar checada manual
        </Button>
      </Stack>

      <Paper elevation={3} sx={{ p: 2.5, borderRadius: "16px", mb: 2 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(5, minmax(0, 1fr))",
            },
            gap: 2,
            alignItems: "center",
          }}
        >
          <TextField
            type="date"
            label="Fecha inicio"
            size="small"
            fullWidth
            value={fechaInicio}
            onChange={(event) => setFechaInicio(event.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
          />
          <TextField
            type="date"
            label="Fecha fin"
            size="small"
            fullWidth
            value={fechaFin}
            onChange={(event) => setFechaFin(event.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
          />
          <SucursalSelect
            sucursales={sucursales}
            value={sucursal}
            onChange={setSucursal}
            loading={cargandoSucursales}
            permitirTodas
            label="Sucursal"
          />
          <FormControl fullWidth size="small">
            <InputLabel id="bitacora-departamento">Departamento</InputLabel>
            <Select
              labelId="bitacora-departamento"
              label="Departamento"
              value={departamento}
              onChange={(event) => {
                const raw = event.target.value as number | "";
                setDepartamento(raw === "" ? "" : Number(raw));
              }}
              sx={{ borderRadius: "8px", bgcolor: "#fff" }}
            >
              <MenuItem value="">Todos los departamentos</MenuItem>
              {departamentos.map((item) => (
                <MenuItem
                  key={item.claveDepartamento}
                  value={item.claveDepartamento}
                >
                  {item.descripcionDepartamento}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <EmpleadoSelector
            value={empleado}
            onChange={setEmpleado}
            label="Empleado (opcional)"
            clearable
          />
        </Box>

        {mensajeRango ? (
          <Alert severity="warning" sx={{ mt: 2, borderRadius: "10px" }}>
            {mensajeRango}
          </Alert>
        ) : null}
        {error ? (
          <Alert severity="error" sx={{ mt: 2, borderRadius: "10px" }}>
            {getApiErrorMessage(
              error,
              "No se pudo consultar la bitácora cruda."
            )}
          </Alert>
        ) : null}
      </Paper>

      <Paper elevation={3} sx={{ p: 2, borderRadius: "16px" }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", sm: "center" }}
          spacing={1.5}
          sx={{ mb: 1.5 }}
        >
          <Typography
            variant="subtitle1"
            sx={{ fontWeight: 700, color: "#1a365d" }}
          >
            Movimientos registrados ({bitacora.length})
          </Typography>
          <Button
            variant="outlined"
            size="small"
            startIcon={
              isFetching ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <Refresh />
              )
            }
            onClick={() => refetch()}
            disabled={!rangoValido || isFetching}
            sx={{
              textTransform: "none",
              borderRadius: "8px",
              borderColor: "#1a365d",
              color: "#1a365d",
              alignSelf: { xs: "flex-start", sm: "center" },
            }}
          >
            Actualizar
          </Button>
        </Stack>

        <Box sx={{ height: 560, width: "100%" }}>
          <DataGrid<IBitacoraRow>
            rows={filas}
            columns={columnas}
            loading={isFetching}
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            pageSizeOptions={[10, 25, 50, 100]}
            disableRowSelectionOnClick
            rowHeight={46}
            localeText={{ noRowsLabel: "Sin movimientos en el periodo" }}
            sx={{
              border: "1px solid #e0e0e0",
              borderRadius: "12px",
              "& .MuiDataGrid-columnHeaders": {
                bgcolor: "#f5f5f5",
                color: "#1a365d",
                fontWeight: 700,
              },
              "& .MuiDataGrid-columnHeaderTitle": { fontWeight: 700 },
              "& .MuiDataGrid-cell": {
                display: "flex",
                alignItems: "center",
              },
              "& .MuiDataGrid-row:hover": { bgcolor: "#fafafa" },
            }}
          />
        </Box>
      </Paper>

      <Dialog
        open={modalAbierto}
        onClose={cerrarModalManual}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle sx={{ color: "#1a365d", fontWeight: 700 }}>
          Registrar checada manual
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {errorManual ? (
              <Alert severity="error" sx={{ borderRadius: "10px" }}>
                {errorManual}
              </Alert>
            ) : null}
            <EmpleadoSelector
              value={manualEmpleado}
              onChange={setManualEmpleado}
              label="Empleado"
              clearable={false}
            />
            <SucursalSelect
              sucursales={sucursales}
              value={manualSucursal}
              onChange={setManualSucursal}
              loading={cargandoSucursales}
              label="Sucursal"
            />
            <TextField
              type="datetime-local"
              label="Fecha y hora"
              fullWidth
              size="small"
              value={manualFechaHora}
              onChange={(event) => setManualFechaHora(event.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: "8px" } }}
            />
            <Box>
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, color: "#333", mb: 0.5 }}
              >
                Tipo de movimiento
              </Typography>
              <RadioGroup
                row
                value={manualEsEntrada ? "entrada" : "salida"}
                onChange={(event) =>
                  setManualEsEntrada(event.target.value === "entrada")
                }
              >
                <FormControlLabel
                  value="entrada"
                  control={<Radio />}
                  label="Entrada"
                />
                <FormControlLabel
                  value="salida"
                  control={<Radio />}
                  label="Salida"
                />
              </RadioGroup>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            onClick={cerrarModalManual}
            disabled={guardandoManual}
            sx={{ textTransform: "none" }}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleGuardarManual}
            disabled={guardandoManual}
            startIcon={
              guardandoManual ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
            sx={{
              textTransform: "none",
              borderRadius: "8px",
              bgcolor: "#1a365d",
              fontWeight: 600,
              "&:hover": { bgcolor: "#122746" },
            }}
          >
            {guardandoManual ? "Guardando..." : "Guardar checada"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
