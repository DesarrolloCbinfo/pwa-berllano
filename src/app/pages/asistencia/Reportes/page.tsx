import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { FileDownload, Refresh } from "@mui/icons-material";
import {
  DataGrid,
  type GridColDef,
  type GridPaginationModel,
  type GridRenderCellParams,
} from "@mui/x-data-grid";
import { useQuery } from "@tanstack/react-query";
import { useSessionContext } from "../../../../context/SessionProvider";
import useAsistencia from "../hooks/useAsistencia";
import EmpleadoSelector from "../components/EmpleadoSelector";
import SucursalSelect from "../components/SucursalSelect";
import type {
  IEmpleadoAsistencia,
  IIncidenciaDia,
} from "../interfaces/asistencia";
import {
  exportarAExcel,
  formatFechaCorta,
  formatFechaHora,
  formatHora,
  getApiErrorMessage,
  getEstatusDiaEstilo,
  todayDateOnly,
} from "../utils/asistenciaUtils";

interface IIncidenciaRow extends IIncidenciaDia {
  id: string;
}

function KpiCard({
  label,
  value,
  bg,
  color,
  border,
}: {
  label: string;
  value: number;
  bg: string;
  color: string;
  border: string;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: "14px",
        bgcolor: bg,
        border: `1.5px solid ${border}`,
        minWidth: 150,
        flex: "1 1 150px",
      }}
    >
      <Typography
        variant="caption"
        sx={{ color, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" }}
      >
        {label}
      </Typography>
      <Typography
        variant="h4"
        sx={{
          color,
          fontWeight: 700,
          fontFamily: '"Playfair Display", Georgia, serif',
          lineHeight: 1.2,
        }}
      >
        {value}
      </Typography>
    </Paper>
  );
}

export default function ReportesPage() {
  const { session } = useSessionContext();
  const {
    consultarSucursales,
    consultarDepartamentos,
    consultarIncidenciasDia,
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

  useEffect(() => {
    if (sucursales.length === 0) return;
    if (
      sucursal !== "" &&
      !sucursales.some((item) => item.claveSucursal === sucursal)
    ) {
      setSucursal("");
    }
  }, [sucursales, sucursal]);

  const rangoValido = Boolean(
    fechaInicio && fechaFin && fechaInicio <= fechaFin
  );

  const {
    data: incidencias = [],
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      "asistencia-incidencias",
      fechaInicio,
      fechaFin,
      sucursal,
      departamento,
      empleado?.claveEmpleado ?? "",
    ],
    queryFn: () =>
      consultarIncidenciasDia({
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

  const filas = useMemo<IIncidenciaRow[]>(
    () =>
      incidencias.map((incidencia, index) => ({
        ...incidencia,
        id: `${incidencia.claveEmpleado}-${incidencia.fecha}-${index}`,
      })),
    [incidencias]
  );

  const kpis = useMemo(() => {
    const conteo = {
      total: incidencias.length,
      asistencia: 0,
      retardo: 0,
      falta: 0,
      descanso: 0,
    };
    for (const incidencia of incidencias) {
      if (incidencia.estatusDia === "ASISTENCIA") conteo.asistencia += 1;
      else if (incidencia.estatusDia === "RETARDO") conteo.retardo += 1;
      else if (incidencia.estatusDia === "FALTA") conteo.falta += 1;
      else if (incidencia.estatusDia === "DESCANSO") conteo.descanso += 1;
    }
    return conteo;
  }, [incidencias]);

  const columnas = useMemo<GridColDef<IIncidenciaRow>[]>(
    () => [
      {
        field: "fecha",
        headerName: "Fecha",
        width: 105,
        valueGetter: (_value, row) => formatFechaCorta(row.fecha),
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
        minWidth: 190,
      },
      {
        field: "departamento",
        headerName: "Departamento",
        flex: 0.8,
        minWidth: 150,
      },
      {
        field: "nombreSucursal",
        headerName: "Sucursal",
        flex: 0.8,
        minWidth: 150,
      },
      {
        field: "descripcionTurno",
        headerName: "Turno",
        flex: 1,
        minWidth: 170,
      },
      {
        field: "horarioTurno",
        headerName: "Horario",
        width: 120,
        sortable: false,
        valueGetter: (_value, row) =>
          `${formatHora(row.turnoEntrada)} - ${formatHora(row.turnoSalida)}`,
      },
      {
        field: "primeraChecadaEntrada",
        headerName: "Primera checada",
        width: 155,
        valueGetter: (_value, row) =>
          row.primeraChecadaEntrada
            ? formatFechaHora(row.primeraChecadaEntrada)
            : "—",
      },
      {
        field: "estatusDia",
        headerName: "Estatus",
        width: 130,
        renderCell: (params: GridRenderCellParams<IIncidenciaRow>) => {
          const estilo = getEstatusDiaEstilo(params.row.estatusDia);
          return (
            <Box
              component="span"
              sx={{
                px: 1.2,
                py: 0.3,
                borderRadius: "999px",
                fontSize: "0.72rem",
                fontWeight: 700,
                bgcolor: estilo.bg,
                color: estilo.color,
                border: `1px solid ${estilo.color}33`,
              }}
            >
              {estilo.label}
            </Box>
          );
        },
      },
    ],
    []
  );

  const handleExportar = () => {
    if (incidencias.length === 0) return;
    const rows = incidencias.map((incidencia) => ({
      Fecha: formatFechaCorta(incidencia.fecha),
      "Clave empleado": incidencia.claveEmpleado,
      "Nombre completo": incidencia.nombreCompleto,
      Departamento: incidencia.departamento,
      Sucursal: incidencia.nombreSucursal,
      Turno: incidencia.descripcionTurno,
      Entrada: formatHora(incidencia.turnoEntrada),
      Salida: formatHora(incidencia.turnoSalida),
      "Primera checada": formatFechaHora(incidencia.primeraChecadaEntrada),
      Estatus: incidencia.estatusDia,
    }));
    exportarAExcel(
      rows,
      `incidencias_${fechaInicio}_${fechaFin}`,
      "Incidencias"
    );
  };

  const mensajeRango = !fechaInicio || !fechaFin
    ? "Selecciona la fecha de inicio y fin."
    : fechaInicio > fechaFin
      ? "La fecha de inicio no puede ser mayor que la fecha de fin."
      : "";

  return (
    <Box sx={{ position: "relative", zIndex: 1, py: 1 }}>
      <Typography
        variant="h5"
        sx={{ color: "#1a365d", fontWeight: 700, mb: 2 }}
      >
        Tablero de Incidencias y Asistencias
      </Typography>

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
            <InputLabel id="filtro-departamento">Departamento</InputLabel>
            <Select
              labelId="filtro-departamento"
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
              "No se pudieron consultar las incidencias."
            )}
          </Alert>
        ) : null}
      </Paper>

      <Stack
        direction="row"
        spacing={1.5}
        flexWrap="wrap"
        useFlexGap
        sx={{ mb: 2 }}
      >
        <KpiCard
          label="Total"
          value={kpis.total}
          bg="#F5F5F5"
          color="#1a1a1a"
          border="#DDDDDD"
        />
        <KpiCard
          label="Asistencias"
          value={kpis.asistencia}
          bg="#E8F5E9"
          color="#2E7D32"
          border="#2E7D32"
        />
        <KpiCard
          label="Retardos"
          value={kpis.retardo}
          bg="#FFF3E0"
          color="#E65100"
          border="#ED6C02"
        />
        <KpiCard
          label="Faltas"
          value={kpis.falta}
          bg="#FFEBEE"
          color="#C62828"
          border="#C62828"
        />
        <KpiCard
          label="Descansos"
          value={kpis.descanso}
          bg="#ECEFF1"
          color="#455A64"
          border="#90A4AE"
        />
      </Stack>

      <Paper elevation={3} sx={{ p: 2, borderRadius: "16px" }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", sm: "center" }}
          spacing={1.5}
          sx={{ mb: 1.5 }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#1a365d" }}>
            Incidencias del periodo ({incidencias.length})
          </Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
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
              }}
            >
              Actualizar
            </Button>
            <Button
              variant="contained"
              size="small"
              startIcon={<FileDownload />}
              onClick={handleExportar}
              disabled={incidencias.length === 0}
              sx={{
                textTransform: "none",
                borderRadius: "8px",
                bgcolor: "#1a365d",
                fontWeight: 600,
                "&:hover": { bgcolor: "#122746" },
              }}
            >
              Exportar a Excel
            </Button>
          </Stack>
        </Stack>

        <Box sx={{ height: 560, width: "100%" }}>
          <DataGrid<IIncidenciaRow>
            rows={filas}
            columns={columnas}
            loading={isFetching}
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            pageSizeOptions={[10, 25, 50, 100]}
            disableRowSelectionOnClick
            rowHeight={46}
            localeText={{ noRowsLabel: "Sin incidencias en el periodo" }}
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
    </Box>
  );
}
