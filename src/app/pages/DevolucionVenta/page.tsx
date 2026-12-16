import { useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { Search } from "@mui/icons-material";
import Swal from "sweetalert2";
import useConsumoApi from "../../../hooks/useConsumoApi";
import { useSessionContext } from "../../../context/SessionProvider";

interface RenglonDevolucion {
  clave_prod: string;
  descripcion: string;
  cantidad: number;
  precio: number;
  importe: number;
  cve_cliente: string;
  cliente: string;
  credito: number;
  fecha_venta: string;
  caja: number;
}

const formatoMoneda = (valor: number) =>
  `$${(valor || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function DevolucionVenta() {
  const { consumoApi } = useConsumoApi();
  const { session } = useSessionContext();

  const [folioVenta, setFolioVenta] = useState("");
  const [renglones, setRenglones] = useState<RenglonDevolucion[]>([]);
  const [observaciones, setObservaciones] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const ventaCargada = renglones.length > 0;
  const cliente = ventaCargada ? renglones[0].cliente : "";
  const esCredito = ventaCargada ? Number(renglones[0].credito) === 1 : false;
  const total = renglones.reduce((acc, r) => acc + (Number(r.importe) || 0), 0);
  const fechaDev = new Date().toLocaleString("es-MX");

  const limpiar = () => {
    setFolioVenta("");
    setRenglones([]);
    setObservaciones("");
  };

  const handleBuscar = async () => {
    const folio = Number(folioVenta || 0);
    const sucursalSesion = Number(session?.sucursal || 0);

    if (!folio) {
      Swal.fire({ icon: "warning", title: "Folio requerido", text: "Ingresa el folio de la venta a devolver.", confirmButtonColor: "#333333" });
      return;
    }
    if (sucursalSesion <= 0) {
      Swal.fire({ icon: "error", title: "Sin sucursal", text: "No se pudo identificar la sucursal de la sesión.", confirmButtonColor: "#333333" });
      return;
    }

    setBuscando(true);
    setRenglones([]);
    try {
      const response = await consumoApi.get("/api/DevolucionesVenta/sp_bw_devolucion_venta_sel", {
        params: { sucursal: sucursalSesion, no_venta2: folio },
      });

      const filas = Array.isArray(response.data) ? response.data : [];
      if (filas.length === 0) {
        Swal.fire({ icon: "info", title: "Sin detalle", text: "La venta no tiene renglones para devolver.", confirmButtonColor: "#333333" });
        return;
      }
      setRenglones(filas);
    } catch (error: any) {
      Swal.fire({
        icon: "warning",
        title: "No se puede devolver",
        text: error?.response?.data?.mensaje || "No se pudo consultar la venta.",
        confirmButtonColor: "#333333",
      });
    } finally {
      setBuscando(false);
    }
  };

  const handleAceptar = async () => {
    if (!ventaCargada) return;

    const confirmacion = await Swal.fire({
      title: "¿Aceptar la Devolución?",
      html: `Se devolverán <b>todos los renglones</b> de la venta <b>${folioVenta}</b> por un total de <b>${formatoMoneda(total)}</b>.<br/>Esta acción no se puede deshacer.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sí, devolver",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#d32f2f",
      cancelButtonColor: "#333333",
    });

    if (!confirmacion.isConfirmed) return;

    setGuardando(true);
    try {
      const response = await consumoApi.post("/api/DevolucionesVenta/sp_bw_devolucion_venta_ins", null, {
        params: {
          sucursal: Number(session?.sucursal || 0),
          no_venta2: Number(folioVenta),
          usuario: String(session?.id ?? ""),
          observaciones: observaciones || "",
        },
      });

      const filas = Array.isArray(response.data) ? response.data : [];
      const folioDev = filas[0]?.folio_devolucion ?? "";

      await Swal.fire({
        icon: "success",
        title: "Devolución registrada",
        text: `La devolución se registró con el folio ${folioDev}.`,
        confirmButtonColor: "#333333",
      });
      limpiar();
    } catch (error: any) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error?.response?.data?.mensaje || "No se pudo registrar la devolución.",
        confirmButtonColor: "#333333",
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ border: '1px solid #2c3e50', p: 1.5, mb: 2, borderRadius: '6px', backgroundColor: '#fff', display: 'flex', justifyContent: 'space-between', maxWidth: 1100, boxSizing: 'border-box' }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#1a365d', fontFamily: 'Georgia, "Times New Roman", serif', lineHeight: 1.1, fontSize: '1.1rem', textTransform: 'uppercase' }}>
            Devoluciones Sobre Ventas
          </Typography>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="body1" sx={{ fontWeight: 'bold', color: '#333', lineHeight: 1.1, fontSize: '0.9rem' }}>
            {new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: '2-digit' }).replaceAll('/', '-')}
          </Typography>
        </Box>
      </Box>

      <Card elevation={0} sx={{ border: "1px solid #8c8c8c", borderRadius: 0, bgcolor: "#fff", maxWidth: 1100 }}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          {/* ENCABEZADO */}
          <Grid container spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField
                label="Folio de Venta"
                type="number"
                size="small"
                fullWidth
                value={folioVenta}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9]/g, '');
                  setFolioVenta(val);
                }}
                onKeyDown={(e) => {
                  if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) e.preventDefault();
                  if (e.key === "Enter") handleBuscar();
                }}
                disabled={buscando || guardando}
                InputLabelProps={{ shrink: true }}
                inputProps={{ min: 0 }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 2 }}>
              <Button
                variant="contained"
                size="small"
                fullWidth
                startIcon={<Search />}
                onClick={handleBuscar}
                disabled={buscando || guardando}
                sx={{
                  bgcolor: "#000000",
                  color: "#ffffff",
                  textTransform: "none",
                  boxShadow: "none",
                  height: 40,
                  "&.Mui-disabled": { bgcolor: "#9e9e9e", color: "#fff" },
                }}
              >
                {buscando ? "Buscando..." : "Buscar"}
              </Button>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Fecha de Devolución"
                size="small"
                fullWidth
                value={fechaDev}
                disabled
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <FormControlLabel
                control={<Checkbox checked={esCredito} disabled />}
                label="Venta Original a crédito"
              />
            </Grid>
          </Grid>

          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Cliente"
                size="small"
                fullWidth
                value={cliente}
                disabled
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
          </Grid>

          {/* DETALLE */}
          <TableContainer component={Paper} variant="outlined" sx={{ borderColor: "#8c8c8c", borderRadius: 0, mb: 2, maxHeight: 400 }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: "bold", bgcolor: "#f5f5f5", borderBottom: "2px solid #000" }}>Clave</TableCell>
                  <TableCell sx={{ fontWeight: "bold", bgcolor: "#f5f5f5", borderBottom: "2px solid #000" }}>Descripción</TableCell>
                  <TableCell align="right" sx={{ fontWeight: "bold", bgcolor: "#f5f5f5", borderBottom: "2px solid #000" }}>Cantidad</TableCell>
                  <TableCell align="right" sx={{ fontWeight: "bold", bgcolor: "#f5f5f5", borderBottom: "2px solid #000" }}>Precio</TableCell>
                  <TableCell align="right" sx={{ fontWeight: "bold", bgcolor: "#f5f5f5", borderBottom: "2px solid #000" }}>Importe</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {renglones.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 6, color: "grey.500" }}>
                      Ingresa el folio de la venta y presiona Buscar
                    </TableCell>
                  </TableRow>
                ) : (
                  renglones.map((r, idx) => (
                    <TableRow key={idx} sx={{ "&:nth-of-type(odd)": { backgroundColor: "#fafafa" } }}>
                      <TableCell>{r.clave_prod}</TableCell>
                      <TableCell>{r.descripcion}</TableCell>
                      <TableCell align="right">{r.cantidad}</TableCell>
                      <TableCell align="right">{formatoMoneda(Number(r.precio))}</TableCell>
                      <TableCell align="right">{formatoMoneda(Number(r.importe))}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          {/* OBSERVACIONES Y TOTAL */}
          <Grid container spacing={2} alignItems="flex-end" sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 8 }}>
              <TextField
                label="Observaciones"
                size="small"
                fullWidth
                multiline
                minRows={2}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                disabled={guardando}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Paper variant="outlined" sx={{ p: 1.5, borderColor: "#8c8c8c", borderRadius: 0, textAlign: "right", bgcolor: "#f5f5f5" }}>
                <Typography variant="body2" sx={{ color: "grey.700" }}>Total de la venta</Typography>
                <Typography variant="h5" sx={{ fontWeight: "bold" }}>{formatoMoneda(total)}</Typography>
              </Paper>
            </Grid>
          </Grid>

          {/* BOTON ACEPTAR */}
          <Stack direction="row" justifyContent="flex-end">
            <Button
              variant="contained"
              size="large"
              onClick={handleAceptar}
              disabled={!ventaCargada || guardando || buscando}
              sx={{
                bgcolor: "#000000",
                color: "#ffffff",
                textTransform: "none",
                boxShadow: "none",
                px: 4,
                "&.Mui-disabled": { bgcolor: "#9e9e9e", color: "#fff" },
              }}
            >
              {guardando ? "Procesando..." : "Aceptar la Devolución"}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
