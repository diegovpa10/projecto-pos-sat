const API_BASE_URL = '/api';

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('sat_pos_token');

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  // Si es un archivo binario (ej. descarga XML o PDF)
  if (options.responseType === 'blob') {
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || 'Error al descargar archivo');
    }
    return response.blob();
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.mensaje || data.message || `Error ${response.status}: ${response.statusText}`);
  }

  return data;
}

export const api = {
  // Auth
  login: (usuario, password) => apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ usuario, password }) }),
  getPerfil: () => apiRequest('/auth/perfil'),

  // Ventas y POS
  crearVenta: (ventaData) => apiRequest('/ventas', { method: 'POST', body: JSON.stringify(ventaData) }),
  getVentas: (params = '') => apiRequest(`/ventas${params}`),
  getVentaById: (id) => apiRequest(`/ventas/${id}`),
  getCorteCaja: (fecha = '') => apiRequest(`/ventas/corte-caja${fecha ? `?fecha=${fecha}` : ''}`),

  // Facturas
  emitirFactura: (ventaId) => apiRequest(`/facturas/emitir/${ventaId}`, { method: 'POST' }),
  getFacturas: (params = '') => apiRequest(`/facturas${params}`),
  getFacturaById: (id) => apiRequest(`/facturas/${id}`),
  reenviarCorreoFactura: (id, email) => apiRequest(`/facturas/${id}/reenviar-correo`, { method: 'POST', body: JSON.stringify({ email }) }),
  cancelarFactura: (id, data) => apiRequest(`/facturas/${id}/cancelar`, { method: 'POST', body: JSON.stringify(data) }),
  descargarXml: (id) => apiRequest(`/facturas/${id}/xml`, { responseType: 'blob' }),
  descargarPdf: (id) => apiRequest(`/facturas/${id}/pdf`, { responseType: 'blob' }),

  // Clientes
  getClientes: (params = '') => apiRequest(`/clientes${params}`),
  getClienteById: (id) => apiRequest(`/clientes/${id}`),
  crearCliente: (data) => apiRequest('/clientes', { method: 'POST', body: JSON.stringify(data) }),
  actualizarCliente: (id, data) => apiRequest(`/clientes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  eliminarCliente: (id) => apiRequest(`/clientes/${id}`, { method: 'DELETE' }),

  // Productos
  getProductos: (params = '') => apiRequest(`/productos${params}`),
  getProductoById: (id) => apiRequest(`/productos/${id}`),
  crearProducto: (data) => apiRequest('/productos', { method: 'POST', body: JSON.stringify(data) }),
  actualizarProducto: (id, data) => apiRequest(`/productos/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  eliminarProducto: (id) => apiRequest(`/productos/${id}`, { method: 'DELETE' }),

  // Proveedores
  getProveedores: (params = '') => apiRequest(`/proveedores${params}`),
  crearProveedor: (data) => apiRequest('/proveedores', { method: 'POST', body: JSON.stringify(data) }),
  actualizarProveedor: (id, data) => apiRequest(`/proveedores/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  eliminarProveedor: (id) => apiRequest(`/proveedores/${id}`, { method: 'DELETE' }),

  // Categorías
  getCategorias: (params = '') => apiRequest(`/categorias${params}`),
  crearCategoria: (data) => apiRequest('/categorias', { method: 'POST', body: JSON.stringify(data) }),
  actualizarCategoria: (id, data) => apiRequest(`/categorias/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  eliminarCategoria: (id) => apiRequest(`/categorias/${id}`, { method: 'DELETE' }),

  // Catálogos SAT
  getRegimenesFiscales: () => apiRequest('/catalogos/regimenes-fiscales'),
  getUsosCFDI: () => apiRequest('/catalogos/usos-cfdi'),
  getFormasPago: () => apiRequest('/catalogos/formas-pago'),
  getMetodosPago: () => apiRequest('/catalogos/metodos-pago'),
  getUnidadesMedida: () => apiRequest('/catalogos/unidades-medida'),
  getClavesProdServ: (busqueda = '') => apiRequest(`/catalogos/claves-prodserv${busqueda ? `?busqueda=${encodeURIComponent(busqueda)}` : ''}`),
  getObjetosImpuesto: () => apiRequest('/catalogos/objetos-impuesto'),
  getMotivosCancelacion: () => apiRequest('/catalogos/motivos-cancelacion'),

  // Bitácora
  getBitacora: (params = '') => apiRequest(`/bitacora${params}`),

  // Configuración Emisor
  getConfiguracionEmisor: () => apiRequest('/configuracion-emisor'),
  actualizarConfiguracionEmisor: (data) => apiRequest('/configuracion-emisor', { method: 'PUT', body: JSON.stringify(data) })
};
