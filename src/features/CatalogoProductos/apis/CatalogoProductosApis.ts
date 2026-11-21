import type {
  PrecioListaPayload,
  ProductoAltaParams,
} from "../types/CatalogoProductosTypes";

const BASE = "/api/CatProductosC";

type QueryValue = string | number | boolean | null | undefined;

function query(params: Record<string, QueryValue>) {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === null || value === undefined) return;
    search.set(key, String(value));
  });

  return search.toString();
}

export const CatalogoProductosApis = {
  areas: () => `${BASE}/sp_bw_cat_combo_areas`,
  marcas: () => `${BASE}/sp_bw_cat_combo_marcas`,
  marcasFamilias: () => `${BASE}/sp_bw_cat_marcasfamilias_sel`,
  sucursales: () => `${BASE}/sp_bw_cat_combo_sucursales`,
  proveedores: () => `${BASE}/sp_bw_cat_combo_proveedores`,
  finalidades: () => `${BASE}/sp_bw_cat_combo_finalidades`,
  deptos: (area: string) =>
    `${BASE}/sp_bw_cat_combo_deptos?${query({ area })}`,
  clases: (area: string, depto: string) =>
    `${BASE}/sp_bw_cat_combo_clases?${query({ area, depto })}`,
  buscar: (sucursal: number) =>
    `${BASE}/sp_bw_cat_producto_busqueda_autocomplete?${query({ sucursal })}`,
  insertar: (params: ProductoAltaParams) =>
    `${BASE}/sp_bw_cat_combo_productos_inse?${query(
      params as unknown as Record<string, QueryValue>
    )}`,
  guardarCantidades: (clave: string) =>
    `${BASE}/sp_bw_cat_producto_cantidades_save?${query({ clave })}`,
  guardarPrecios: (clave: string) =>
    `${BASE}/sp_bw_cat_producto_precios_update?${query({ clave })}`,
  precios: (clave: string) =>
    `${BASE}/sp_bw_cat_producto_precios?${query({ clave })}`,
};

export type { PrecioListaPayload };
