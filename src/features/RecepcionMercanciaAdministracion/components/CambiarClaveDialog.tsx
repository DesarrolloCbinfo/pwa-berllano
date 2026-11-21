import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import useConsumoApi from "../../../hooks/useConsumoApi";
import { CatalogoProductosApis } from "../../CatalogoProductos/apis/CatalogoProductosApis";
import type { CatalogoBusquedaItem } from "../../CatalogoProductos/types/CatalogoProductosTypes";
import { obtenerMensajeError } from "../../CatalogoProductos/utils/errores";
import { RecepcionMercanciaAdministracionApis } from "../apis/RecepcionMercanciaAdministracionApis";

interface Props {
  open: boolean;
  id: number;
  claveActual: string;
  descripcionActual: string;
  sucursal: number;
  onClose: () => void;
  onSaved: () => void;
}

export default function CambiarClaveDialog({
  open,
  id,
  claveActual,
  descripcionActual,
  sucursal,
  onClose,
  onSaved,
}: Props) {
  const { consumoApi } = useConsumoApi();
  const apiRef = useRef(consumoApi);

  const [opciones, setOpciones] = useState<CatalogoBusquedaItem[]>([]);
  const [seleccionado, setSeleccionado] = useState<CatalogoBusquedaItem | null>(
    null
  );
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRef.current = consumoApi;
  }, [consumoApi]);

  useEffect(() => {
    if (!open) return;

    setSeleccionado(null);
    setError("");

    if (sucursal <= 0) {
      setOpciones([]);
      setError("No se pudo determinar la sucursal para consultar el catálogo.");
      return;
    }

    let activo = true;

    const cargar = async () => {
      setCargando(true);
      try {
        const { data } = await apiRef.current.get<CatalogoBusquedaItem[]>(
          CatalogoProductosApis.buscar(sucursal)
        );
        if (activo) setOpciones(data ?? []);
      } catch (catalogoError) {
        if (activo) {
          setError(
            obtenerMensajeError(
              catalogoError,
              "No se pudo consultar el catálogo de productos."
            )
          );
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    void cargar();

    return () => {
      activo = false;
    };
  }, [open, sucursal]);

  const handleConfirmar = async () => {
    if (!seleccionado) {
      setError("Selecciona un producto del catálogo.");
      return;
    }

    setGuardando(true);
    setError("");

    try {
      const { data } = await apiRef.current.put(
        RecepcionMercanciaAdministracionApis.cambiarClave(
          id,
          seleccionado.clave
        )
      );

      const resultado = Array.isArray(data) ? data[0] : data;
      const codigo = Number(resultado?.codigo ?? 200);

      if (codigo !== 200) {
        throw new Error(
          String(
            resultado?.mensaje ||
              "No se pudo actualizar la clave de la recepción."
          )
        );
      }

      onSaved();
      onClose();
    } catch (cambioError) {
      setError(
        obtenerMensajeError(
          cambioError,
          "No se pudo actualizar la clave de la recepción."
        )
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Cambiar clave de recepción</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Box
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 1,
              p: 1.5,
            }}
          >
            <Typography variant="caption" color="text.secondary">
              Clave actual
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {claveActual}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {descripcionActual}
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" onClose={() => setError("")}>
              {error}
            </Alert>
          )}

          <Autocomplete
            options={opciones}
            value={seleccionado}
            onChange={(_, value) => setSeleccionado(value)}
            loading={cargando}
            getOptionLabel={(option) =>
              `${option.clave} - ${option.descripcion1 ?? ""}`
            }
            isOptionEqualToValue={(option, value) =>
              option.clave === value.clave
            }
            noOptionsText="No se encontraron productos"
            loadingText="Consultando catálogo..."
            renderInput={(params) => (
              <TextField
                {...params}
                label="Producto del catálogo"
                placeholder="Escribe clave o descripción"
                InputProps={{
                  ...params.InputProps,
                  endAdornment: (
                    <>
                      {cargando && <CircularProgress size={18} />}
                      {params.InputProps.endAdornment}
                    </>
                  ),
                }}
              />
            )}
          />

          {seleccionado && (
            <Box
              sx={{
                border: "1px solid",
                borderColor: "success.main",
                borderRadius: 1,
                p: 1.5,
                bgcolor: "success.50",
              }}
            >
              <Typography variant="caption" color="text.secondary">
                Nueva clave
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {seleccionado.clave}
              </Typography>
              <Typography variant="body2">
                {seleccionado.descripcion1}
              </Typography>
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={guardando} color="inherit">
          Cancelar
        </Button>
        <Button
          variant="contained"
          onClick={handleConfirmar}
          disabled={guardando || cargando || !seleccionado}
        >
          {guardando ? "Actualizando..." : "Cambiar clave"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
