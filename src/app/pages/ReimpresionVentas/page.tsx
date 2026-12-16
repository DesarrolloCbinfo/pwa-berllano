import { useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { ArrowBack, Receipt } from "@mui/icons-material";
import { useNavigate } from "react-router";
import Swal from "sweetalert2";
import useConsumoApi from "../../../hooks/useConsumoApi";
import useConsumoWorker from "../../../hooks/useConsumoWorker";
import { useSessionContext } from "../../../context/SessionProvider";
import { routes } from "../../../utils/Routes";
import type { ITicketLinea } from "../../../interfaces/workerInterfaces";

export default function ReimpresionVentas() {
  const navigate = useNavigate();
  const { consumoApi } = useConsumoApi();
  const { imprimirTicketWorker } = useConsumoWorker();
  const { session } = useSessionContext();

  const [folioIni, setFolioIni] = useState("");
  const [folioFin, setFolioFin] = useState("");
  const [fechaIni, setFechaIni] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [imprimiendo, setImprimiendo] = useState(false);
  const [progreso, setProgreso] = useState("");

  const imprimirFolios = async (folios: number[]) => {
    const sucursalSesion = Number(session?.sucursal || 0);
    let impresos = 0;
    let fallidos = 0;

    for (let i = 0; i < folios.length; i++) {
      const folio = folios[i];
      setProgreso(`Imprimiendo folio ${folio} (${i + 1} de ${folios.length})`);

      try {
        const ticketRes = await consumoApi.get(
          "/api/PuntoDeVenta/sp_ticket_venta_raz_dataset",
          { params: { no_venta3: folio, suc: sucursalSesion, caja: 1 } },
        );

        const dataset = ticketRes.data?.ticket_dataset;
        if (!Array.isArray(dataset) || dataset.length === 0) {
          fallidos++;
          continue;
        }

        const ok = await imprimirTicketWorker(dataset as ITicketLinea[]);
        if (ok) impresos++;
        else fallidos++;
      } catch {
        fallidos++;
      }
    }

    return { impresos, fallidos };
  };

  const ejecutarReimpresion = async (params: Record<string, unknown>) => {
    const sucursalSesion = Number(session?.sucursal || 0);
    if (sucursalSesion <= 0) {
      Swal.fire({ icon: "error", title: "Sin sucursal", text: "No se pudo identificar la sucursal de la sesión." });
      return;
    }

    setImprimiendo(true);
    setProgreso("Consultando folios...");

    try {
      const response = await consumoApi.get(
        "/api/PuntoDeVenta/sp_bw_reimpresion_raz_folios_sel",
        { params: { sucursal: sucursalSesion, ...params } },
      );

      const filas = Array.isArray(response.data) ? response.data : [];
      const folios = filas
        .map((fila: any) => Number(fila.folio ?? 0))
        .filter((folio: number) => folio > 0);

      if (folios.length === 0) {
        Swal.fire({ icon: "info", title: "Sin ventas", text: "No se encontraron ventas en el rango indicado." });
        return;
      }

      const { impresos, fallidos } = await imprimirFolios(folios);

      Swal.fire({
        icon: fallidos === 0 ? "success" : "warning",
        title: "Reimpresión terminada",
        text: `Tickets impresos: ${impresos}` + (fallidos > 0 ? `, fallidos: ${fallidos}` : ""),
      });
    } catch (error: any) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error?.response?.data?.mensaje || "No se pudo completar la reimpresión.",
      });
    } finally {
      setImprimiendo(false);
      setProgreso("");
    }
  };

  const handleImprimirPorFolios = () => {
    const ini = Number(folioIni || 0);
    const fin = Number(folioFin || 0);

    if (!ini || !fin) {
      Swal.fire({ icon: "warning", title: "Datos incompletos", text: "No puedes ingresar valores nulos" });
      return;
    }

    if (ini > fin) {
      Swal.fire({ icon: "warning", title: "Rango inválido", text: "El folio inicial no puede ser mayor al folio final." });
      return;
    }

    void ejecutarReimpresion({ folio_ini: ini, folio_fin: fin });
  };

  const handleImprimirPorFechas = () => {
    if (!fechaIni || !fechaFin) {
      Swal.fire({ icon: "warning", title: "Datos incompletos", text: "No puedes ingresar valores nulos" });
      return;
    }

    if (fechaIni > fechaFin) {
      Swal.fire({ icon: "warning", title: "Rango inválido", text: "La fecha inicial no puede ser mayor a la fecha final." });
      return;
    }

    void ejecutarReimpresion({ fecha_ini: fechaIni, fecha_fin: fechaFin });
  };

  return (
    <Box sx={{ pb: 4 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <IconButton aria-label="Regresar" onClick={() => navigate(routes.mainMenu)}>
          <ArrowBack />
        </IconButton>
        <Receipt sx={{ fontSize: 34 }} />
        <Typography variant="h4">Reimpresión de Ventas</Typography>
        <Box sx={{ flexGrow: 1 }} />
        <Typography variant="body2" sx={{ color: "grey.700" }}>
          SUC: {session?.dSucursal ?? session?.sucursal ?? ""}
        </Typography>
      </Stack>

      <Card elevation={0} sx={{ border: "1px solid #8c8c8c", borderRadius: 0, bgcolor: "#fff", maxWidth: 900 }}>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" sx={{ mb: 3 }}>Reimpresión</Typography>

          <Grid container spacing={4}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Paper variant="outlined" sx={{ p: 2, borderColor: "#8c8c8c", borderRadius: 0 }}>
                <Stack spacing={2}>
                  <TextField
                    label="Del Folio"
                    type="number"
                    size="small"
                    fullWidth
                    value={folioIni}
                    onChange={(e) => setFolioIni(e.target.value)}
                    disabled={imprimiendo}
                    InputLabelProps={{ shrink: true }}
                  />
                  <TextField
                    label="Al Folio"
                    type="number"
                    size="small"
                    fullWidth
                    value={folioFin}
                    onChange={(e) => setFolioFin(e.target.value)}
                    disabled={imprimiendo}
                    InputLabelProps={{ shrink: true }}
                  />
                  <Button
                    variant="contained"
                    size="small"
                    onClick={handleImprimirPorFolios}
                    disabled={imprimiendo}
                    sx={{
                      bgcolor: "#000000",
                      color: "#ffffff",
                      textTransform: "none",
                      boxShadow: "none",
                      "&.Mui-disabled": { bgcolor: "#9e9e9e", color: "#fff" },
                    }}
                  >
                    Imprimir Tickets
                  </Button>
                </Stack>
              </Paper>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Paper variant="outlined" sx={{ p: 2, borderColor: "#8c8c8c", borderRadius: 0 }}>
                <Stack spacing={2}>
                  <TextField
                    label="Fecha inicial"
                    type="date"
                    size="small"
                    fullWidth
                    value={fechaIni}
                    onChange={(e) => setFechaIni(e.target.value)}
                    disabled={imprimiendo}
                    InputLabelProps={{ shrink: true }}
                  />
                  <TextField
                    label="Fecha final"
                    type="date"
                    size="small"
                    fullWidth
                    value={fechaFin}
                    onChange={(e) => setFechaFin(e.target.value)}
                    disabled={imprimiendo}
                    InputLabelProps={{ shrink: true }}
                  />
                  <Button
                    variant="contained"
                    size="small"
                    onClick={handleImprimirPorFechas}
                    disabled={imprimiendo}
                    sx={{
                      bgcolor: "#000000",
                      color: "#ffffff",
                      textTransform: "none",
                      boxShadow: "none",
                      "&.Mui-disabled": { bgcolor: "#9e9e9e", color: "#fff" },
                    }}
                  >
                    Imprimir Tickets
                  </Button>
                </Stack>
              </Paper>
            </Grid>
          </Grid>

          {progreso && (
            <Typography sx={{ mt: 3, fontWeight: 600, color: "grey.700" }}>
              {progreso}
            </Typography>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
