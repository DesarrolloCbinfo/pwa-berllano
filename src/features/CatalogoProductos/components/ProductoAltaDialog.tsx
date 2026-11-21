import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import useConsumoApi from "../../../hooks/useConsumoApi";
import { CatalogoProductosApis } from "../apis/CatalogoProductosApis";
import type {
  CatalogoComboItem,
  MarcaFamiliaRel,
  ProductoAltaParams,
  ProductoForm,
} from "../types/CatalogoProductosTypes";
import { obtenerMensajeError } from "../utils/errores";

interface Props {
  open: boolean;
  clave: string;
  descripcion: string;
  sucursalOrigen: number;
  onClose: () => void;
  onSaved: () => void;
}

const commonProps = {
  fullWidth: true,
  size: "small" as const,
  variant: "outlined" as const,
};

const sectionStyle = {
  p: 2.5,
  bgcolor: "background.paper",
  borderRadius: 2,
  border: "1px solid",
  borderColor: "divider",
};

function initialForm(
  clave: string,
  descripcion: string,
  sucursalOrigen: number
): ProductoForm {
  return {
    clave_prod: clave,
    descripcion,
    descripcion_corta: descripcion.slice(0, 20),
    marca: "",
    familia: "",
    area: "",
    depto: "",
    clase: "",
    observacion: "",
    costo_sin_iva: 0,
    tasa_iva: 0.16,
    costo_con_iva: 0,
    costo_promedio: 0,
    unidad_paq: 1,
    costo_unitario: 0,
    costo_unitario_iva: 0,
    costo_autorizado: 0,
    en_promocion: false,
    precio_promocion: 0,
    fecha_inicio_promo: "",
    fecha_final_promo: "",
    es_insumo: false,
    es_servicio: false,
    inventariable: true,
    entrega_directa: true,
    fraccionable: false,
    obsoleto: false,
    es_producto: true,
    es_kit: false,
    controlado: false,
    producto_libre: true,
    clave_proveedor: "",
    clave_sas: "",
    clave_sap: "",
    sucursal_origen: sucursalOrigen > 0 ? String(sucursalOrigen) : "",
    finalidad: "",
    comision: 0,
    unidad_paq_traspaso: 1,
    dias_rotacion: 0,
    version: "",
    fecha_alta: "",
    fecha_act: "",
  };
}

export default function ProductoAltaDialog({
  open,
  clave,
  descripcion,
  sucursalOrigen,
  onClose,
  onSaved,
}: Props) {
  const { consumoApi } = useConsumoApi();
  const apiRef = useRef(consumoApi);

  useEffect(() => {
    apiRef.current = consumoApi;
  }, [consumoApi]);

  const [form, setForm] = useState<ProductoForm>(() =>
    initialForm(clave, descripcion, sucursalOrigen)
  );
  const [tab, setTab] = useState(0);
  const [areas, setAreas] = useState<CatalogoComboItem[]>([]);
  const [marcasFamilias, setMarcasFamilias] = useState<MarcaFamiliaRel[]>([]);
  const [proveedores, setProveedores] = useState<CatalogoComboItem[]>([]);
  const [sucursales, setSucursales] = useState<CatalogoComboItem[]>([]);
  const [finalidades, setFinalidades] = useState<CatalogoComboItem[]>([]);
  const [deptos, setDeptos] = useState<CatalogoComboItem[]>([]);
  const [clases, setClases] = useState<CatalogoComboItem[]>([]);
  const [cantidades, setCantidades] = useState<number[]>([]);
  const [cargandoCatalogos, setCargandoCatalogos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    setForm(initialForm(clave, descripcion, sucursalOrigen));
    setTab(0);
    setDeptos([]);
    setClases([]);
    setCantidades([]);
    setError("");

    let activo = true;

    const cargarCatalogos = async () => {
      setCargandoCatalogos(true);
      try {
        const [
          areasRes,
          marcasFamRes,
          sucursalesRes,
          proveedoresRes,
          finalidadesRes,
        ] = await Promise.all([
          apiRef.current.get<CatalogoComboItem[]>(CatalogoProductosApis.areas()),
          apiRef.current.get<MarcaFamiliaRel[]>(
            CatalogoProductosApis.marcasFamilias()
          ),
          apiRef.current.get<CatalogoComboItem[]>(
            CatalogoProductosApis.sucursales()
          ),
          apiRef.current.get<CatalogoComboItem[]>(
            CatalogoProductosApis.proveedores()
          ),
          apiRef.current.get<CatalogoComboItem[]>(
            CatalogoProductosApis.finalidades()
          ),
        ]);

        if (!activo) return;

        setAreas(areasRes.data ?? []);
        setMarcasFamilias(marcasFamRes.data ?? []);
        setSucursales(sucursalesRes.data ?? []);
        setProveedores(proveedoresRes.data ?? []);
        setFinalidades(finalidadesRes.data ?? []);
      } catch (catalogoError) {
        if (!activo) return;
        setError(
          obtenerMensajeError(
            catalogoError,
            "No se pudieron cargar los catálogos del producto."
          )
        );
      } finally {
        if (activo) setCargandoCatalogos(false);
      }
    };

    void cargarCatalogos();

    return () => {
      activo = false;
    };
  }, [open, clave, descripcion, sucursalOrigen]);

  const marcasUnicas = useMemo(() => {
    const mapa = new Map<string, { id: string | number; desc: string }>();
    marcasFamilias.forEach((item) => {
      const id = String(item.id_marca);
      if (!mapa.has(id)) {
        mapa.set(id, { id: item.id_marca, desc: item.marca_desc });
      }
    });
    return Array.from(mapa.values());
  }, [marcasFamilias]);

  const familiasFiltradas = useMemo(
    () =>
      marcasFamilias.filter(
        (item) => String(item.id_marca) === String(form.marca)
      ),
    [marcasFamilias, form.marca]
  );

  const costosCalculados = useMemo(() => {
    const costo = Number(form.costo_sin_iva) || 0;
    const tasa = Number(form.tasa_iva) || 0;
    const paquete = Number(form.unidad_paq) || 1;
    const unitario = costo / paquete;

    return {
      costoConIva: costo * (1 + tasa),
      costoUnitario: unitario,
      costoUnitarioIva: unitario * (1 + tasa),
    };
  }, [form.costo_sin_iva, form.tasa_iva, form.unidad_paq]);

  const cargarDeptos = async (area: string) => {
    try {
      const { data } = await consumoApi.get<CatalogoComboItem[]>(
        CatalogoProductosApis.deptos(area)
      );
      setDeptos(data ?? []);
    } catch (deptoError) {
      setError(
        obtenerMensajeError(deptoError, "No se pudieron cargar los departamentos.")
      );
    }
  };

  const cargarClases = async (area: string, depto: string) => {
    try {
      const { data } = await consumoApi.get<CatalogoComboItem[]>(
        CatalogoProductosApis.clases(area, depto)
      );
      setClases(data ?? []);
    } catch (claseError) {
      setError(
        obtenerMensajeError(claseError, "No se pudieron cargar las clases.")
      );
    }
  };

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const target = event.target as HTMLInputElement;
    const { name, value, type, checked } = target;
    let nuevoValor: string | number | boolean = type === "checkbox" ? checked : value;

    if ((name === "tasa_iva" || name === "comision") && value !== "") {
      nuevoValor = Number(value) / 100;
    }

    if (name === "area") {
      setForm((prev) => ({
        ...prev,
        area: String(value),
        depto: "",
        clase: "",
      }));
      setDeptos([]);
      setClases([]);
      if (value) void cargarDeptos(String(value));
      return;
    }

    if (name === "depto") {
      setForm((prev) => ({
        ...prev,
        depto: String(value),
        clase: "",
      }));
      setClases([]);
      if (form.area && value) void cargarClases(form.area, String(value));
      return;
    }

    if (name === "marca") {
      setForm((prev) => ({ ...prev, marca: String(value), familia: "" }));
      return;
    }

    setForm((prev) => {
      const siguiente = {
        ...prev,
        [name]: nuevoValor,
      } as ProductoForm;

      if (type === "checkbox" && checked === true) {
        switch (name) {
          case "es_insumo":
            siguiente.es_servicio = false;
            siguiente.es_producto = false;
            siguiente.es_kit = false;
            break;
          case "es_servicio":
          case "es_kit":
            siguiente.es_insumo = false;
            siguiente.inventariable = false;
            siguiente.entrega_directa = false;
            siguiente.fraccionable = false;
            siguiente.es_producto = false;
            siguiente.controlado = false;
            siguiente.producto_libre = false;
            break;
          case "es_producto":
            siguiente.es_insumo = false;
            siguiente.es_servicio = false;
            siguiente.es_kit = false;
            break;
          case "inventariable":
          case "entrega_directa":
          case "fraccionable":
          case "controlado":
          case "producto_libre":
            siguiente.es_servicio = false;
            siguiente.es_kit = false;
            break;
          default:
            break;
        }
      }

      return siguiente;
    });
  };

  const handleGuardar = async () => {
    const faltantes: string[] = [];

    if (!form.clave_prod.trim()) faltantes.push("clave");
    if (!form.descripcion.trim()) faltantes.push("descripción");
    if (!form.marca) faltantes.push("marca");
    if (!form.familia) faltantes.push("familia");
    if (!form.area) faltantes.push("área");
    if (!form.depto) faltantes.push("departamento");
    if (!form.clase) faltantes.push("clase");
    if (!form.sucursal_origen) faltantes.push("sucursal de origen");

    if (faltantes.length > 0) {
      setError(`Completa los campos obligatorios: ${faltantes.join(", ")}.`);
      return;
    }

    const marcaRel = marcasUnicas.find(
      (marca) => String(marca.id) === String(form.marca)
    );

    if (!marcaRel) {
      setError("La marca seleccionada no es válida.");
      return;
    }

    const paquete = Math.max(1, Math.trunc(Number(form.unidad_paq) || 1));
    const params: ProductoAltaParams = {
      clave_prod: form.clave_prod.trim(),
      descripcion: form.descripcion.trim(),
      descripcion_corta:
        form.descripcion_corta.trim() || form.descripcion.trim().slice(0, 20),
      marca: marcaRel.desc,
      marcaFam1: Math.trunc(Number(form.familia) || 0),
      area: form.area,
      depto: form.depto,
      clase: form.clase,
      observacion: form.observacion.trim(),
      costo: Number(form.costo_sin_iva) || 0,
      tasa_iva: Number(form.tasa_iva) || 0,
      unidad_paq: paquete,
      comision: Number(form.comision) || 0,
      finalidad: Math.trunc(Number(form.finalidad) || 0),
      sucursal_origen: Math.trunc(Number(form.sucursal_origen) || 0),
      unidad_paq_traspaso: Math.max(
        1,
        Math.trunc(Number(form.unidad_paq_traspaso) || 1)
      ),
      clave_sas: form.clave_sas.trim(),
      clave_prov: form.clave_proveedor.trim(),
      inventariable: form.inventariable,
      controlado: form.controlado,
      obsoleto: form.obsoleto,
      es_fraccion: form.fraccionable,
      es_kit: form.es_kit,
      es_insumo: form.es_insumo,
      es_servicio: form.es_servicio,
      es_producto: form.es_producto,
      productoLibre: form.producto_libre,
      entregaDirecta: form.entrega_directa,
      version: form.version.trim(),
      promocion: form.en_promocion,
      precio_promocion: Number(form.precio_promocion) || 0,
      fecha_inicio: form.en_promocion ? form.fecha_inicio_promo || null : null,
      fecha_final: form.en_promocion ? form.fecha_final_promo || null : null,
    };

    setGuardando(true);
    setError("");

    try {
      await consumoApi.post(CatalogoProductosApis.insertar(params));

      const cantidadesValidas = cantidades.filter(
        (cantidad) => Number.isFinite(cantidad) && cantidad > 0
      );

      if (cantidadesValidas.length > 0) {
        await consumoApi.post(
          CatalogoProductosApis.guardarCantidades(params.clave_prod),
          cantidadesValidas
        );
      }

      onSaved();
      onClose();
    } catch (guardarError) {
      setError(
        obtenerMensajeError(
          guardarError,
          "No se pudo registrar el producto en el catálogo."
        )
      );
    } finally {
      setGuardando(false);
    }
  };

  const agregarCantidad = () => setCantidades((prev) => [...prev, 0]);

  const actualizarCantidad = (index: number, valor: string) => {
    setCantidades((prev) =>
      prev.map((cantidad, posicion) =>
        posicion === index ? Number(valor) : cantidad
      )
    );
  };

  const eliminarCantidad = (index: number) => {
    setCantidades((prev) => prev.filter((_, posicion) => posicion !== index));
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <Box
        sx={{
          px: 3,
          py: 2,
          bgcolor: "grey.900",
          color: "common.white",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Nuevo producto de catálogo
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.8 }}>
            Clave: {form.clave_prod}
          </Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: "common.white" }}>
          <CloseIcon />
        </IconButton>
      </Box>

      <Tabs
        value={tab}
        onChange={(_, value: number) => setTab(value)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ px: 2, borderBottom: "1px solid", borderColor: "divider" }}
      >
        <Tab label="General" />
        <Tab label="Costos y precios" />
        <Tab label="Logística" />
        <Tab label="Configuración" />
      </Tabs>

      <DialogContent sx={{ bgcolor: "grey.50" }}>
        {cargandoCatalogos && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
            <CircularProgress size={20} />
            <Typography variant="body2">Cargando catálogos...</Typography>
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
            {error}
          </Alert>
        )}

        {tab === 0 && (
          <Box sx={sectionStyle}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
              Datos del producto
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 2 }}>
                <TextField
                  {...commonProps}
                  label="Clave"
                  name="clave_prod"
                  value={form.clave_prod}
                  disabled
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  {...commonProps}
                  label="Descripción corta"
                  name="descripcion_corta"
                  value={form.descripcion_corta}
                  onChange={handleChange}
                  inputProps={{ maxLength: 160 }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  {...commonProps}
                  label="Descripción completa"
                  name="descripcion"
                  value={form.descripcion}
                  onChange={handleChange}
                  required
                />
              </Grid>

              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  {...commonProps}
                  select
                  label="Marca"
                  name="marca"
                  value={form.marca}
                  onChange={handleChange}
                  required
                >
                  {marcasUnicas.map((marca) => (
                    <MenuItem key={marca.id} value={String(marca.id)}>
                      {marca.desc}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 3 }}>
                <TextField
                  {...commonProps}
                  select
                  label="Familia"
                  name="familia"
                  value={form.familia}
                  onChange={handleChange}
                  disabled={!form.marca}
                  required
                >
                  {familiasFiltradas.length > 0 ? (
                    familiasFiltradas.map((familia) => (
                      <MenuItem
                        key={familia.id_familia}
                        value={String(familia.id_familia)}
                      >
                        {familia.familia}
                      </MenuItem>
                    ))
                  ) : (
                    <MenuItem disabled value="">
                      Seleccione marca
                    </MenuItem>
                  )}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 2 }}>
                <TextField
                  {...commonProps}
                  select
                  label="Área"
                  name="area"
                  value={form.area}
                  onChange={handleChange}
                  required
                >
                  {areas.map((area) => (
                    <MenuItem key={area.id} value={String(area.id)}>
                      {area.descripcion}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 2 }}>
                <TextField
                  {...commonProps}
                  select
                  label="Departamento"
                  name="depto"
                  value={form.depto}
                  onChange={handleChange}
                  disabled={!form.area}
                  required
                >
                  {deptos.map((depto) => (
                    <MenuItem key={depto.id} value={String(depto.id)}>
                      {depto.descripcion}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 2 }}>
                <TextField
                  {...commonProps}
                  select
                  label="Clase"
                  name="clase"
                  value={form.clase}
                  onChange={handleChange}
                  disabled={!form.depto}
                  required
                >
                  {clases.map((clase) => (
                    <MenuItem key={clase.id} value={String(clase.id)}>
                      {clase.descripcion}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <TextField
                  {...commonProps}
                  label="Observaciones"
                  name="observacion"
                  value={form.observacion}
                  onChange={handleChange}
                  multiline
                  minRows={2}
                />
              </Grid>
            </Grid>
          </Box>
        )}

        {tab === 1 && (
          <StackSpacing>
            <Box sx={sectionStyle}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                Estructura de costos
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Unidades por paquete"
                    name="unidad_paq"
                    type="number"
                    value={form.unidad_paq}
                    onChange={handleChange}
                    inputProps={{ min: 1, step: 1 }}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Tasa IVA (%)"
                    name="tasa_iva"
                    type="number"
                    value={Math.round(Number(form.tasa_iva) * 100)}
                    onChange={handleChange}
                    inputProps={{ min: 0, step: 1 }}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Costo sin IVA"
                    name="costo_sin_iva"
                    type="number"
                    value={form.costo_sin_iva}
                    onChange={handleChange}
                    inputProps={{ min: 0, step: "0.01" }}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Costo con IVA"
                    value={costosCalculados.costoConIva.toFixed(2)}
                    disabled
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Costo unitario"
                    value={costosCalculados.costoUnitario.toFixed(2)}
                    disabled
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Costo unitario c/IVA"
                    value={costosCalculados.costoUnitarioIva.toFixed(2)}
                    disabled
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Comisión (%)"
                    name="comision"
                    type="number"
                    value={Math.round(Number(form.comision) * 100)}
                    onChange={handleChange}
                    inputProps={{ min: 0, step: 1 }}
                  />
                </Grid>
              </Grid>
            </Box>

            <Box sx={sectionStyle}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                Promoción
              </Typography>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, md: 3 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        name="en_promocion"
                        checked={form.en_promocion}
                        onChange={handleChange}
                      />
                    }
                    label="Activar promoción"
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Inicio"
                    name="fecha_inicio_promo"
                    type="date"
                    value={form.fecha_inicio_promo}
                    onChange={handleChange}
                    InputLabelProps={{ shrink: true }}
                    disabled={!form.en_promocion}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Fin"
                    name="fecha_final_promo"
                    type="date"
                    value={form.fecha_final_promo}
                    onChange={handleChange}
                    InputLabelProps={{ shrink: true }}
                    disabled={!form.en_promocion}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField
                    {...commonProps}
                    label="Precio promoción"
                    name="precio_promocion"
                    type="number"
                    value={form.precio_promocion}
                    onChange={handleChange}
                    inputProps={{ min: 0, step: "0.01" }}
                    disabled={!form.en_promocion}
                  />
                </Grid>
              </Grid>
            </Box>

            <Box sx={sectionStyle}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                Listas de precios
              </Typography>
              <Alert severity="info">
                Las listas de precios se generan o actualizan desde el módulo de
                catálogo después de registrar el producto.
              </Alert>
            </Box>
          </StackSpacing>
        )}

        {tab === 2 && (
          <StackSpacing>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Box sx={sectionStyle}>
                  <Typography
                    variant="subtitle1"
                    sx={{ fontWeight: 700, mb: 2 }}
                  >
                    Datos externos
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12 }}>
                      <TextField
                        {...commonProps}
                        select
                        label="Proveedor"
                        name="clave_proveedor"
                        value={form.clave_proveedor}
                        onChange={handleChange}
                      >
                        {proveedores.map((proveedor) => (
                          <MenuItem key={proveedor.id} value={String(proveedor.id)}>
                            {proveedor.descripcion}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12 }}>
                      <TextField
                        {...commonProps}
                        label="Clave SAP"
                        name="clave_sap"
                        value={form.clave_sap}
                        onChange={handleChange}
                      />
                    </Grid>
                    <Grid size={{ xs: 12 }}>
                      <TextField
                        {...commonProps}
                        label="Clave SAS"
                        name="clave_sas"
                        value={form.clave_sas}
                        onChange={handleChange}
                      />
                    </Grid>
                    <Grid size={{ xs: 12 }}>
                      <TextField
                        {...commonProps}
                        select
                        label="Finalidad"
                        name="finalidad"
                        value={form.finalidad}
                        onChange={handleChange}
                      >
                        {finalidades.map((finalidad) => (
                          <MenuItem key={finalidad.id} value={String(finalidad.id)}>
                            {finalidad.descripcion}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                  </Grid>
                </Box>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <Box sx={sectionStyle}>
                  <Typography
                    variant="subtitle1"
                    sx={{ fontWeight: 700, mb: 2 }}
                  >
                    Control interno
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12 }}>
                      <TextField
                        {...commonProps}
                        select
                        label="Sucursal de origen"
                        name="sucursal_origen"
                        value={form.sucursal_origen}
                        onChange={handleChange}
                        required
                      >
                        {sucursales.map((sucursal) => (
                          <MenuItem key={sucursal.id} value={String(sucursal.id)}>
                            {sucursal.descripcion}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        {...commonProps}
                        label="Unidades paq. traspaso"
                        name="unidad_paq_traspaso"
                        type="number"
                        value={form.unidad_paq_traspaso}
                        onChange={handleChange}
                        inputProps={{ min: 1, step: 1 }}
                      />
                    </Grid>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        {...commonProps}
                        label="Versión"
                        name="version"
                        value={form.version}
                        onChange={handleChange}
                      />
                    </Grid>
                  </Grid>
                </Box>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Box sx={sectionStyle}>
                  <Typography
                    variant="subtitle1"
                    sx={{ fontWeight: 700, mb: 2 }}
                  >
                    Cantidades a descargar
                  </Typography>
                  <TableContainer
                    component={Paper}
                    variant="outlined"
                    sx={{ maxWidth: 420 }}
                  >
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Cantidad</TableCell>
                          <TableCell align="center" width={80}>
                            Acción
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {cantidades.map((cantidad, index) => (
                          <TableRow key={`cantidad-${index}`}>
                            <TableCell>
                              <TextField
                                variant="standard"
                                type="number"
                                value={cantidad}
                                onChange={(event) =>
                                  actualizarCantidad(index, event.target.value)
                                }
                                inputProps={{ min: 0, step: "any" }}
                                fullWidth
                              />
                            </TableCell>
                            <TableCell align="center">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => eliminarCantidad(index)}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow>
                          <TableCell colSpan={2} align="center">
                            <Button size="small" onClick={agregarCantidad}>
                              Agregar cantidad
                            </Button>
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              </Grid>
            </Grid>
          </StackSpacing>
        )}

        {tab === 3 && (
          <Box sx={sectionStyle}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
              Banderas y permisos
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <Grid container spacing={1.5}>
              {[
                { label: "Es insumo", name: "es_insumo" },
                { label: "Fraccionable", name: "fraccionable" },
                { label: "Es kit", name: "es_kit" },
                { label: "Es servicio", name: "es_servicio" },
                { label: "Obsoleto", name: "obsoleto" },
                { label: "Controlado", name: "controlado" },
                { label: "Inventariable", name: "inventariable" },
                { label: "Es producto", name: "es_producto" },
                { label: "Producto libre", name: "producto_libre" },
                { label: "Entrega directa", name: "entrega_directa" },
              ].map((bandera) => (
                <Grid size={{ xs: 12, sm: 6, md: 4 }} key={bandera.name}>
                  <Box
                    sx={{
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 1,
                      px: 1,
                      py: 0.5,
                    }}
                  >
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          name={bandera.name}
                          checked={Boolean(
                            form[bandera.name as keyof ProductoForm]
                          )}
                          onChange={handleChange}
                        />
                      }
                      label={bandera.label}
                    />
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: "1px solid", borderColor: "divider" }}>
        <Button onClick={onClose} disabled={guardando} color="inherit">
          Cancelar
        </Button>
        <Button
          variant="contained"
          onClick={handleGuardar}
          disabled={guardando || cargandoCatalogos}
        >
          {guardando ? "Registrando..." : "Registrar producto"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function StackSpacing({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {children}
    </Box>
  );
}
