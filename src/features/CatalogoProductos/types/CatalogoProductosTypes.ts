export interface CatalogoComboItem {
  id: string | number;
  descripcion: string;
}

export interface MarcaFamiliaRel {
  id_familia: string | number;
  id_marca: string | number;
  familia: string;
  marca_desc: string;
}

export interface CatalogoBusquedaItem {
  clave: string;
  descripcion1: string;
  etiqueta_busqueda?: string;
  costo_sin_iva?: number;
  costo_iva?: number;
}

export interface ProductoForm {
  clave_prod: string;
  descripcion: string;
  descripcion_corta: string;
  marca: string;
  familia: string;
  area: string;
  depto: string;
  clase: string;
  observacion: string;
  costo_sin_iva: number;
  tasa_iva: number;
  costo_con_iva: number;
  costo_promedio: number;
  unidad_paq: number;
  costo_unitario: number;
  costo_unitario_iva: number;
  costo_autorizado: number;
  en_promocion: boolean;
  precio_promocion: number;
  fecha_inicio_promo: string;
  fecha_final_promo: string;
  es_insumo: boolean;
  es_servicio: boolean;
  inventariable: boolean;
  entrega_directa: boolean;
  fraccionable: boolean;
  obsoleto: boolean;
  es_producto: boolean;
  es_kit: boolean;
  controlado: boolean;
  producto_libre: boolean;
  clave_proveedor: string;
  clave_sas: string;
  clave_sap: string;
  sucursal_origen: string;
  finalidad: string;
  comision: number;
  unidad_paq_traspaso: number;
  dias_rotacion: number;
  version: string;
  fecha_alta: string;
  fecha_act: string;
}

export interface ProductoAltaParams {
  clave_prod: string;
  descripcion: string;
  descripcion_corta: string;
  marca: string;
  marcaFam1: number;
  area: string;
  depto: string;
  clase: string;
  observacion: string;
  costo: number;
  tasa_iva: number;
  unidad_paq: number;
  comision: number;
  finalidad: number;
  sucursal_origen: number;
  unidad_paq_traspaso: number;
  clave_sas: string;
  clave_prov: string;
  inventariable: boolean;
  controlado: boolean;
  obsoleto: boolean;
  es_fraccion: boolean;
  es_kit: boolean;
  es_insumo: boolean;
  es_servicio: boolean;
  es_producto: boolean;
  productoLibre: boolean;
  entregaDirecta: boolean;
  version: string;
  promocion: boolean;
  precio_promocion: number;
  fecha_inicio: string | null;
  fecha_final: string | null;
}

export interface PrecioListaPayload {
  clave_lista: number;
  precio: number;
  margen: number;
}
