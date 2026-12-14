import { useId } from "react";
import {
  Box,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material";
import type { ISucursalAsistencia } from "../interfaces/asistencia";

interface Props {
  sucursales: ISucursalAsistencia[];
  value: number | "";
  onChange: (claveSucursal: number | "") => void;
  label?: string;
  loading?: boolean;
  disabled?: boolean;
  showCompany?: boolean;
  permitirTodas?: boolean;
  sx?: SxProps<Theme>;
}

export default function SucursalSelect({
  sucursales,
  value,
  onChange,
  label = "Sucursal",
  loading,
  disabled,
  showCompany = false,
  permitirTodas = false,
  sx,
}: Props) {
  const labelId = useId();

  return (
    <FormControl
      fullWidth
      size="small"
      disabled={disabled || loading}
      sx={sx}
    >
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        label={label}
        value={value}
        onChange={(event) => {
          const raw = event.target.value as number | "";
          if (raw === "") {
            onChange("");
            return;
          }
          onChange(Number(raw));
        }}
        sx={{ borderRadius: "8px", bgcolor: "#fff" }}
        endAdornment={
          loading ? <CircularProgress size={16} sx={{ mr: 2 }} /> : undefined
        }
      >
        {permitirTodas ? (
          <MenuItem value="">Todas las sucursales</MenuItem>
        ) : (
          <MenuItem value="" disabled>
            {sucursales.length === 0 ? "Sin sucursales" : "Selecciona una sucursal"}
          </MenuItem>
        )}
        {sucursales.map((sucursal) => (
          <MenuItem
            key={sucursal.claveSucursal}
            value={sucursal.claveSucursal}
          >
            <Box component="span">
              {sucursal.nombreSucursal}
              {showCompany && sucursal.nombreCia
                ? ` (${sucursal.nombreCia})`
                : ""}
            </Box>
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
