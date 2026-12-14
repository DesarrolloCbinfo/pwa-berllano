import { Autocomplete, CircularProgress, TextField } from "@mui/material";
import type { SxProps, Theme } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import useAsistencia from "../hooks/useAsistencia";
import type { IEmpleadoAsistencia } from "../interfaces/asistencia";

interface Props {
  value: IEmpleadoAsistencia | null;
  onChange: (empleado: IEmpleadoAsistencia | null) => void;
  label?: string;
  disabled?: boolean;
  clearable?: boolean;
  autoFocus?: boolean;
  sx?: SxProps<Theme>;
}

export default function EmpleadoSelector({
  value,
  onChange,
  label = "Empleado",
  disabled,
  clearable = true,
  autoFocus,
  sx,
}: Props) {
  const { consultarEmpleados } = useAsistencia();

  const { data: empleados = [], isFetching } = useQuery<IEmpleadoAsistencia[]>({
    queryKey: ["asistencia-empleados"],
    queryFn: consultarEmpleados,
    staleTime: 5 * 60_000,
  });

  return (
    <Autocomplete<IEmpleadoAsistencia, false, boolean, false>
      options={empleados}
      value={value}
      onChange={(_, nuevo) => onChange(nuevo)}
      getOptionLabel={(option) =>
        option.nombreCompleto
          ? `${option.claveEmpleado} - ${option.nombreCompleto}`
          : option.claveEmpleado
      }
      isOptionEqualToValue={(option, seleccionado) =>
        option.claveEmpleado === seleccionado.claveEmpleado
      }
      filterOptions={(options, state) => {
        const term = state.inputValue.trim().toLowerCase();
        if (!term) return options;
        return options.filter(
          (option) =>
            option.claveEmpleado.toLowerCase().includes(term) ||
            option.nombreCompleto.toLowerCase().includes(term)
        );
      }}
      disableClearable={!clearable}
      loading={isFetching}
      disabled={disabled}
      autoFocus={autoFocus}
      size="small"
      sx={sx}
      noOptionsText="Sin empleados"
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {isFetching ? (
                  <CircularProgress color="inherit" size={16} />
                ) : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
    />
  );
}
