"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Box, Typography, Button, TextField, Grid, 
  Snackbar, Alert, Paper, MenuItem, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions
} from '@mui/material'; 
import { 
  DataGrid, GridColDef, GridToolbar,
  GridPaginationModel, GridPagination, GridRenderCellParams
} from '@mui/x-data-grid';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import Swal from 'sweetalert2';

import useConsumoApi from '../../../hooks/useConsumoApi';
import { useSessionContext } from '../../../context/SessionProvider'; 
import { useAuth } from '../../../context/AuthContext';

const commonProps = {
  fullWidth: true, size: "small" as const, variant: "outlined" as const,
  sx: {
    '& .MuiInputBase-root': { height: '50px', alignItems: 'center', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', '&:hover': { boxShadow: '0 4px 8px rgba(0,0,0,0.1)', borderColor: '#999' } },
    '& .MuiInputLabel-root': { transform: 'translate(14px, 14px) scale(1)', color: '#666', fontWeight: 500 },
    '& .MuiInputLabel-shrink': { transform: 'translate(14px, -9px) scale(0.75)', color: '#333', fontWeight: 600 },
  }
};

const selectProps = {
    ...commonProps,
    SelectProps: { MenuProps: { PaperProps: { sx: { maxHeight: 300 } } } }
};

function CustomPagination() { return <GridPagination />; }

const initialFormState = { 
    usuario: '', clave_perfiles: 0, password: '', 
    nombre: '', celular: '', telefono: '', email: '' 
};

export default function Usuarios() {
  const { consumoApi } = useConsumoApi();
  const { session } = useSessionContext();
  const { token } = useAuth();
  const usuarioSesion =
    token?.usuario ||
    (typeof window !== 'undefined' ? localStorage.getItem('usuario') || '' : '') ||
    String(session?.claveEmpleado || session?.id || '');

  const isSavingRef = useRef(false);

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editForm, setEditForm] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [perfiles, setPerfiles] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(false);
 const [saving, setSaving] = useState(false);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: 50 });
  const [formData, setFormData] = useState(initialFormState);
  
  // Función interceptora para SweetAlert2
  const setMessage = (msg: { text: string, type: 'success' | 'error' | 'info' } | null) => {
    if (!msg) return;
    
    // Si es un "info" (guardado de tabla DataGrid), mostramos un Toast rápido
    if (msg.type === 'info') {
        Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: msg.text,
            showConfirmButton: false,
            timer: 2000
        });
        return;
    }

    // Alertas estándar de SweetAlert2
    Swal.fire({
      title: msg.type === 'success' ? '¡Éxito!' : 'Error',
      text: msg.text,
      icon: msg.type,
      timer: msg.type === 'success' ? 2000 : undefined,
      showConfirmButton: msg.type !== 'success',
      confirmButtonColor: '#333'
    });
  };

  useEffect(() => {
      fetchCatalogos();
  }, [usuarioSesion, session?.cia, session?.sucursal]);

  const fetchCatalogos = async () => {
      setLoading(true);
      try {
          // Cargamos la lista de perfiles
          const resPerfiles = await consumoApi.get('/api/Usuarios/sp_bw_cat_combo_perfiles');
          setPerfiles(Array.isArray(resPerfiles?.data) ? resPerfiles.data : []);

          // Cargamos la tabla principal de usuarios
          const resTabla = await consumoApi.get('/api/Usuarios/sp_bw_cat_usuarios_sel', {
              params: {
                  usuario: usuarioSesion,
                  cia: session?.cia ?? 1,
                  sucursal: session?.sucursal ?? 1,
                  OSUserName: '',
                  OSMachineName: '',
                  IPAddress: '',
              },
          });
          setRows(Array.isArray(resTabla?.data) ? resTabla.data : []);
      } catch (error: any) {
          const mensaje = String(error?.response?.data?.mensaje || '');

          if (/acceso denegado/i.test(mensaje)) {
              Swal.fire({
                  title: 'Permiso requerido',
                  text: 'No cuentas con permisos para consultar el catálogo de usuarios.',
                  icon: 'warning',
                  confirmButtonColor: '#333',
              });
          } else {
              setMessage({
                  text: mensaje || 'Error al cargar catálogos.',
                  type: 'error',
              });
          }
      } finally { setLoading(false); }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const { name, value } = e.target;
      setFormData(prev => ({ ...prev, [name]: value }));
  };

const handleAgregarNuevo = async () => {
        if (isSavingRef.current) return; 

        // Validaciones con SweetAlert directo (Warning)
        if (!formData.usuario.trim()) return Swal.fire('Atención', 'El Usuario es obligatorio.', 'warning');
        if (!formData.nombre.trim()) return Swal.fire('Atención', 'El Nombre es obligatorio.', 'warning');
        if (!formData.password.trim()) return Swal.fire('Atención', 'La Contraseña es obligatoria.', 'warning');
        if (formData.clave_perfiles === 0) return Swal.fire('Atención', 'Seleccione un Perfil válido.', 'warning');

        isSavingRef.current = true;
        setSaving(true);
        try {
            const payload = {
                usuario: formData.usuario.toUpperCase(),
                clave_perfiles: Number(formData.clave_perfiles),
                password: formData.password.toUpperCase(), 
                nombre: formData.nombre.toUpperCase(), 
                celular: formData.celular,
                telefono: formData.telefono,
                email: formData.email
            };

            const res = await consumoApi.post('/api/Usuarios/sp_bw_cat_usuarios_ins', payload);
            if (res.status === 200) {
                setMessage({ text: `Usuario agregado exitosamente.`, type: 'success' });
                fetchCatalogos();
                setFormData(initialFormState);
            }
        } catch (error: any) {
            setMessage({ text: error.response?.data?.mensaje || "Error al agregar el registro.", type: 'error' });
        } finally {
            isSavingRef.current = false;
            setSaving(false);
        }
    };

const handleEliminar = async (clave: string) => {
      const confirmacion = await Swal.fire({
          title: '¿Estás seguro?',
          text: `¿Desea eliminar al usuario ${clave}?`,
          icon: 'warning',
          showCancelButton: true,
          confirmButtonColor: '#d32f2f',
          cancelButtonColor: '#333',
          confirmButtonText: 'Sí, eliminar',
          cancelButtonText: 'Cancelar'
      });

      if (!confirmacion.isConfirmed) return;

      setSaving(true);
      try {
          const res = await consumoApi.delete(`/api/Usuarios/sp_bw_cat_usuarios_del?usuario=${clave}`);
          if (res.status === 200) {
              setMessage({ text: "Usuario eliminado exitosamente.", type: 'success' });
              fetchCatalogos();
          }
      } catch (error: any) {
          setMessage({ text: error.response?.data?.mensaje || "Error al eliminar el registro.", type: 'error' });
      } finally {
          setSaving(false);
      }
  };

  const handleGuardarEdicion = async () => {
      if (!editForm) return;
      if (!editForm.nombre?.trim() || !editForm.password?.trim() || !editForm.clave_perfiles) {
          setMessage({ text: "Nombre, password y perfil son obligatorios.", type: 'error' });
          return;
      }

      setSaving(true);
      try {
          const payload = {
              usuario: editForm.usuario,
              clave_perfiles: Number(editForm.clave_perfiles),
              password: editForm.password?.toUpperCase() || '',
              nombre: editForm.nombre?.toUpperCase() || '',
              celular: editForm.celular,
              telefono: editForm.telefono,
              email: editForm.email
          };

          const res = await consumoApi.put('/api/Usuarios/sp_bw_cat_usuarios_upd', payload);
          if (res.status === 200) {
              setMessage({ text: "Usuario actualizado exitosamente.", type: 'success' });
              setEditDialogOpen(false);
              setEditForm(null);
              fetchCatalogos();
          }
      } catch (error: any) {
          setMessage({ text: error.response?.data?.mensaje || "Error al actualizar el registro.", type: 'error' });
      } finally {
          setSaving(false);
      }
  };

  const columns = useMemo<GridColDef[]>(() => [
        {
        field: 'acciones', headerName: 'Acciones', width: 110, sortable: false, filterable: false, align: 'center', headerAlign: 'center',
        renderCell: (params: GridRenderCellParams) => (
            <Box sx={{ display: 'flex', gap: 0.5 }}>
                <IconButton size="small" sx={{ color: '#333' }} onClick={() => { setEditForm({ ...params.row }); setEditDialogOpen(true); }}>
                    <EditIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" sx={{ color: '#d32f2f' }} onClick={() => handleEliminar(params.row.usuario)}>
                    <DeleteIcon fontSize="small" />
                </IconButton>
            </Box>
        )
    },
    { field: 'usuario', headerName: 'Usuario', width: 120, fontWeight: 'bold', align: 'center', headerAlign: 'center' },
    { field: 'nombre', headerName: 'Nombre', flex: 1, minWidth: 200, align: 'left', headerAlign: 'center' },
    { 
        field: 'clave_perfiles', headerName: 'Perfil ERP', width: 180, align: 'center', headerAlign: 'center',
        type: 'singleSelect', valueOptions: [{ value: 0, label: '-- SELECCIONE --' }, ...perfiles.map(p => ({ value: p.id, label: p.descripcion }))]
    },
    { 
        field: 'password', headerName: 'Password', width: 120, align: 'center', headerAlign: 'center',
        renderCell: () => '******' // Máscara para que no se vea en la tabla
    },
    { field: 'celular', headerName: 'Celular', width: 120, align: 'center', headerAlign: 'center' },
    { field: 'telefono', headerName: 'Teléfono', width: 120, align: 'center', headerAlign: 'center' },
    { field: 'email', headerName: 'Email', width: 200, align: 'left', headerAlign: 'center' },

  ], [perfiles]);

  return (
    <Box sx={{ p: 3, minHeight: '100vh', backgroundColor: '#ececec' }}>
      <Paper sx={{ p: 3, borderRadius: '8px' }}>

        {/* ENCABEZADO */}
        <Box sx={{ border: '1px solid #000000ff', p: 1.5, mb: 2, borderRadius: '8px', backgroundColor: '#fff', display: 'flex', justifyContent: 'space-between' }}>
            <Box>
                <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#000000ff', fontFamily: 'Georgia, "Times New Roman", serif', lineHeight: 1.1, fontSize: '1.1rem' }}>
                    Catálogo de Usuarios del Sistema
                </Typography>
                
            </Box>
            <Box sx={{ textAlign: 'right' }}>
                <Typography variant="body1" sx={{ fontWeight: 'bold', color: '#333', lineHeight: 1.1, fontSize: '0.9rem' }}>
                    {new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: '2-digit' }).replace('.', '')}
                </Typography>
                
            </Box>
        </Box>

        <Grid container spacing={2} justifyContent="center" alignItems="center">
            <Grid item xs={12} md={1}>
                <TextField {...commonProps} label="Usuario*" name="usuario" value={formData.usuario} onChange={handleInputChange} 
                    sx={{ width: '120px', ...commonProps.sx }} />
            </Grid>
            <Grid item xs={12} md={2}>
                <TextField {...commonProps} label="Nombre Completo*" name="nombre" value={formData.nombre} onChange={handleInputChange} 
                    sx={{ width: '200px', ...commonProps.sx }} />
            </Grid>
            <Grid item xs={12} md={1}>
                <TextField {...selectProps} select label="Perfil ERP*" name="clave_perfiles" value={formData.clave_perfiles} onChange={handleInputChange}
                    sx={{ width: '120px', ...selectProps.sx }}>
                    <MenuItem value={0}>-- SELECCIONE --</MenuItem>
                    {perfiles.map(p => <MenuItem key={`p_${p.id}`} value={p.id}>{p.descripcion}</MenuItem>)}
                </TextField>
            </Grid>
            <Grid item xs={12} md={1}>
                <TextField {...commonProps} type="password" label="Password*" name="password" value={formData.password} onChange={handleInputChange} 
                    sx={{ width: '120px', ...commonProps.sx }} />
            </Grid>
            <Grid item xs={12} md={2}>
                <TextField {...commonProps} label="Email" name="email" value={formData.email} onChange={handleInputChange} 
                    sx={{ width: '200px', ...commonProps.sx }} />
            </Grid>
            <Grid item xs={12} md={1}>
                <TextField {...commonProps} label="Celular" name="celular" value={formData.celular} onChange={handleInputChange} 
                    sx={{ width: '120px', ...commonProps.sx }} />
            </Grid>
            <Grid item xs={12} md={1}>
                <TextField {...commonProps} label="Teléfono" name="telefono" value={formData.telefono} onChange={handleInputChange} 
                    sx={{ width: '120px', ...commonProps.sx }} />
            </Grid>
            <Grid item xs={12} md={2}>
                <Button variant="contained" onClick={handleAgregarNuevo} disabled={saving} fullWidth startIcon={<AddIcon />}
                    sx={{ 
                        height: '50px', backgroundColor: '#333333', color: 'white', fontWeight: 600, textTransform: 'none', borderRadius: '8px',
                        boxShadow: '0 4px 12px rgba(51, 51, 51, 0.3)', transition: 'all 0.3s ease',
                        '&:hover': { backgroundColor: '#555555', boxShadow: '0 6px 16px rgba(51, 51, 51, 0.4)', transform: 'translateY(-1px)' }
                    }}>
                    AGREGAR
                </Button>
            </Grid>
        </Grid>
      </Paper>

      {/* TABLA PRINCIPAL */}
        <Box sx={{ mt: 3 }}>
          <Paper sx={{ p: 3, width: '100%', mb: 3, borderRadius: '8px', boxShadow: '0 4px 8px rgba(0,0,0,0.08)', backgroundColor: '#fff' }}>
            
            {/* EL SECRETO ESTÁ AQUÍ: Le damos un height estricto a esta caja */}
            <Box sx={{ height: 600, width: '100%' }}>
              <DataGrid 
                  rows={Array.isArray(rows) ? rows : []} 
                  columns={columns} 
                  getRowId={(row) => row.usuario} 
                  loading={loading || saving} 
                  paginationModel={paginationModel} 
                  onPaginationModelChange={setPaginationModel} 
                  pageSizeOptions={[50, 100, 500]} 
                  slots={{ toolbar: GridToolbar, pagination: CustomPagination }} 
                  slotProps={{ toolbar: { showQuickFilter: true } }} 
                  density="compact"
                  disableRowSelectionOnClick
                  onProcessRowUpdateError={(error) => console.error(error)}
                  sx={{ 
                      border: 'none', 
                      height: '100%', // <-- Le decimos al DataGrid que llene ese 100%
                      '& .MuiDataGrid-columnHeaders': { 
                          borderBottom: '2px solid #000',
                          textAlign: 'center',
                          fontSize: '1rem',
                          fontWeight: 'bold',
                          backgroundColor: '#f5f5f5' // Agregué el fondo gris claro elegante
                      },
                      '& .MuiDataGrid-cell': { borderBottom: '1px solid #e0e0e000' },
                      '& .MuiDataGrid-cell--editable': { backgroundColor: '#f9fbfd', cursor: 'text' }, 
                      '& .MuiDataGrid-cell--editing': { backgroundColor: '#fff', boxShadow: '0 0 5px rgba(25,118,210,0.5)' },
                      // Efecto hover sutil en las filas
                      '& .MuiDataGrid-row': { transition: 'all 0.2s ease' },
                      '& .MuiDataGrid-row:hover': { bgcolor: '#fafafa' }
                  }} 
              />
            </Box>
          </Paper>
        </Box>

      {/* DIALOGO DE EDICION */}
      <Dialog open={editDialogOpen} onClose={() => { setEditDialogOpen(false); setEditForm(null); }} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ backgroundColor: '#000', color: '#fff', fontWeight: 'bold' }}>
              Editar Usuario: {editForm?.usuario}
          </DialogTitle>
          <DialogContent sx={{ pt: 3 }}>
              <Grid container spacing={2} sx={{ mt: 0.5 }}>
                  <Grid item xs={12}>
                      <TextField {...commonProps} label="Nombre Completo*" value={editForm?.nombre || ''}
                          onChange={(e) => setEditForm((f: any) => ({ ...f, nombre: e.target.value }))} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                      <TextField {...selectProps} select label="Perfil ERP*" value={editForm?.clave_perfiles ?? 0}
                          onChange={(e) => setEditForm((f: any) => ({ ...f, clave_perfiles: Number(e.target.value) }))}>
                          <MenuItem value={0}>-- SELECCIONE --</MenuItem>
                          {perfiles.map(pf => <MenuItem key={`ep_${pf.id}`} value={pf.id}>{pf.descripcion}</MenuItem>)}
                      </TextField>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                      <TextField {...commonProps} type="password" label="Password*" value={editForm?.password || ''}
                          onChange={(e) => setEditForm((f: any) => ({ ...f, password: e.target.value }))} />
                  </Grid>
                  <Grid item xs={12}>
                      <TextField {...commonProps} label="Email" value={editForm?.email || ''}
                          onChange={(e) => setEditForm((f: any) => ({ ...f, email: e.target.value }))} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                      <TextField {...commonProps} label="Celular" value={editForm?.celular || ''}
                          onChange={(e) => setEditForm((f: any) => ({ ...f, celular: e.target.value }))} />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                      <TextField {...commonProps} label="Teléfono" value={editForm?.telefono || ''}
                          onChange={(e) => setEditForm((f: any) => ({ ...f, telefono: e.target.value }))} />
                  </Grid>
              </Grid>
          </DialogContent>
          <DialogActions sx={{ p: 2, gap: 1 }}>
              <Button variant="contained" color="inherit" onClick={() => { setEditDialogOpen(false); setEditForm(null); }}
                  sx={{ fontWeight: 'bold', color: 'black', backgroundColor: '#e0e0e0' }}>
                  Cancelar
              </Button>
              <Button variant="contained" onClick={handleGuardarEdicion} disabled={saving}
                  sx={{ fontWeight: 'bold', backgroundColor: '#333333', color: 'white', '&:hover': { backgroundColor: '#555555' } }}>
                  {saving ? 'Guardando...' : 'Guardar'}
              </Button>
          </DialogActions>
      </Dialog>

    </Box>
  );
}