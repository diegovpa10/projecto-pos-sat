import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Package, Plus, Edit2, Trash2, Search, AlertCircle, AlertTriangle, CheckCircle2, X, Lock } from 'lucide-react';

export default function ProductosView() {
  const { puedeEliminar } = useAuth();
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [objetosImp, setObjetosImp] = useState([]);

  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  // Modal
  const [modalAbierto, setModalAbierto] = useState(false);
  const [prodEditando, setProdEditando] = useState(null);
  const [formData, setFormData] = useState({
    codigo_interno: '',
    descripcion: '',
    categoria_id: '',
    proveedor_id: '',
    clave_sat: '01010101',
    unidad_sat: 'H87',
    objeto_imp_codigo: '02',
    precio_compra: '',
    precio_venta: '',
    tasa_iva: 0.16
  });
  const [errorModal, setErrorModal] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cargarProductos();
    cargarCatalogos();
  }, []);

  const cargarProductos = async () => {
    setCargando(true);
    try {
      const res = await api.getProductos();
      if (res.ok) setProductos(res.data);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const cargarCatalogos = async () => {
    try {
      const [resCat, resProv, resUm, resOi] = await Promise.all([
        api.getCategorias(),
        api.getProveedores(),
        api.getUnidadesMedida(),
        api.getObjetosImpuesto()
      ]);
      if (resCat.ok) setCategorias(resCat.data);
      if (resProv.ok) setProveedores(resProv.data);
      if (resUm.ok) setUnidades(resUm.data);
      if (resOi.ok) setObjetosImp(resOi.data);
    } catch (err) {
      console.error('Error al cargar catálogos:', err);
    }
  };

  const abrirModalNuevo = () => {
    setProdEditando(null);
    setFormData({
      codigo_interno: '',
      descripcion: '',
      categoria_id: categorias[0]?.id || '',
      proveedor_id: proveedores[0]?.id || '',
      clave_sat: '01010101',
      unidad_sat: 'H87',
      objeto_imp_codigo: '02',
      precio_compra: '',
      precio_venta: '',
      tasa_iva: 0.16
    });
    setErrorModal('');
    setModalAbierto(true);
  };

  const abrirModalEditar = (p) => {
    setProdEditando(p);
    setFormData({
      codigo_interno: p.codigo_interno,
      descripcion: p.descripcion,
      categoria_id: p.categoria_id,
      proveedor_id: p.proveedor_id,
      clave_sat: p.clave_sat,
      unidad_sat: p.unidad_sat,
      objeto_imp_codigo: p.objeto_imp_codigo,
      precio_compra: p.precio_compra,
      precio_venta: p.precio_venta,
      tasa_iva: p.tasa_iva
    });
    setErrorModal('');
    setModalAbierto(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setErrorModal('');
    try {
      if (prodEditando) {
        await api.actualizarProducto(prodEditando.id, formData);
        setMensaje({ tipo: 'success', texto: 'Producto actualizado exitosamente.' });
      } else {
        await api.crearProducto(formData);
        setMensaje({ tipo: 'success', texto: 'Producto registrado y validado con catálogo SAT.' });
      }
      setModalAbierto(false);
      cargarProductos();
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id, nombre) => {
    if (!window.confirm(`¿Dar de baja lógicamente el producto '${nombre}'?`)) return;
    try {
      await api.eliminarProducto(id);
      setMensaje({ tipo: 'success', texto: 'Producto dado de baja.' });
      cargarProductos();
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

  const productosFiltrados = productos.filter(p =>
    p.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
    p.codigo_interno.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div>
      {mensaje.texto && (
        <div className={`alert alert-${mensaje.tipo}`}>
          {mensaje.tipo === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{mensaje.texto}</span>
          <button className="btn btn-sm btn-icon" onClick={() => setMensaje({ tipo: '', texto: '' })} style={{ marginLeft: 'auto' }}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Catálogo de Productos y Servicios</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Gestión de artículos con claves SAT y asignación de proveedores
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ position: 'relative', width: '260px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '9px', color: '#94a3b8' }} />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '32px' }}
                placeholder="Buscar por código o descripción..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <button className="btn btn-primary" onClick={abrirModalNuevo}>
              <Plus size={16} /> Nuevo Producto
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Descripción</th>
                <th>Categoría</th>
                <th>Proveedor</th>
                <th>Clave SAT / Unidad</th>
                <th>P. Venta</th>
                <th>Estatus</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '30px' }}>Cargando catálogo...</td></tr>
              ) : productosFiltrados.length === 0 ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>No hay productos registrados.</td></tr>
              ) : (
                productosFiltrados.map(p => (
                  <tr key={p.id}>
                    <td><strong style={{ fontFamily: 'monospace' }}>{p.codigo_interno}</strong></td>
                    <td>{p.descripcion}</td>
                    <td>{p.categoria_nombre}</td>
                    <td>{p.proveedor_nombre}</td>
                    <td>
                      <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>{p.clave_sat}</span>
                      <span style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '6px' }}>[{p.unidad_sat}]</span>
                    </td>
                    <td><strong style={{ color: '#2563eb' }}>${Number(p.precio_venta).toFixed(2)}</strong></td>
                    <td>
                      <span className={`badge ${p.estatus === 'ACTIVO' ? 'badge-success' : 'badge-danger'}`}>
                        {p.estatus}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        <button className="btn btn-sm btn-secondary btn-icon" onClick={() => abrirModalEditar(p)}>
                          <Edit2 size={14} />
                        </button>
                        {puedeEliminar ? (
                          <button className="btn btn-sm btn-secondary btn-icon" style={{ color: '#ef4444' }} title="Dar de baja producto" onClick={() => handleEliminar(p.id, p.descripcion)}>
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <button className="btn btn-sm btn-secondary btn-icon" style={{ color: '#94a3b8', cursor: 'not-allowed', opacity: 0.35 }} title="Baja de producto restringida a Supervisores y Administradores" disabled>
                            <Lock size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL CREAR / EDITAR PRODUCTO */}
      {modalAbierto && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {prodEditando ? 'Editar Producto' : 'Nuevo Producto / Servicio'}
              </h3>
              <button className="btn btn-sm btn-icon" onClick={() => setModalAbierto(false)}>
                <X size={16} />
              </button>
            </div>

            {errorModal && (
              <div className="alert alert-danger" style={{ marginBottom: '16px' }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{errorModal}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Código Interno:</label>
                  <input
                    type="text"
                    maxLength={20}
                    className="form-input"
                    placeholder="Ej. PROD-001"
                    title="De 3 a 20 caracteres: letras, números, '-' o '_' (ej. PROD-099)"
                    value={formData.codigo_interno}
                    onChange={(e) => setFormData({ ...formData, codigo_interno: e.target.value.toUpperCase() })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Categoría:</label>
                  <select
                    className="form-select"
                    value={formData.categoria_id}
                    onChange={(e) => setFormData({ ...formData, categoria_id: e.target.value })}
                    required
                  >
                    <option value="">Selecciona una categoría</option>
                    {categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Descripción del Producto o Servicio:</label>
                <input
                  type="text"
                  maxLength={120}
                  className="form-input"
                  placeholder="Ej. Memoria USB 32GB Kingston"
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Proveedor Habitual:</label>
                  <select
                    className="form-select"
                    value={formData.proveedor_id}
                    onChange={(e) => setFormData({ ...formData, proveedor_id: e.target.value })}
                    required
                  >
                    <option value="">Selecciona proveedor</option>
                    {proveedores.map(pr => <option key={pr.id} value={pr.id}>{pr.nombre_comercial}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Clave SAT (c_ClaveProdServ):</label>
                  <input
                    type="text"
                    maxLength={10}
                    className="form-input"
                    placeholder="Ej. 01010101 o 43211500"
                    value={formData.clave_sat}
                    onChange={(e) => setFormData({ ...formData, clave_sat: e.target.value.trim() })}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Unidad de Medida SAT:</label>
                  <select
                    className="form-select"
                    value={formData.unidad_sat}
                    onChange={(e) => setFormData({ ...formData, unidad_sat: e.target.value })}
                    required
                  >
                    {unidades.map(u => <option key={u.codigo_sat} value={u.codigo_sat}>[{u.codigo_sat}] {u.nombre}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Objeto de Impuesto SAT:</label>
                  <select
                    className="form-select"
                    value={formData.objeto_imp_codigo}
                    onChange={(e) => setFormData({ ...formData, objeto_imp_codigo: e.target.value })}
                    required
                  >
                    {objetosImp.map(oi => <option key={oi.codigo} value={oi.codigo}>[{oi.codigo}] {oi.descripcion}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Precio de Compra (Costo):</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    className="form-input"
                    value={formData.precio_compra}
                    onChange={(e) => setFormData({ ...formData, precio_compra: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Precio de Venta (Público):</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    className="form-input"
                    value={formData.precio_venta}
                    onChange={(e) => setFormData({ ...formData, precio_venta: e.target.value })}
                    required
                  />
                </div>
              </div>

              {Number(formData.precio_compra) > 0 &&
               Number(formData.precio_venta) > 0 &&
               Number(formData.precio_venta) < Number(formData.precio_compra) && (
                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  padding: '12px 14px',
                  borderRadius: '8px',
                  backgroundColor: '#fef3c7',
                  border: '1px solid #f59e0b',
                  color: '#92400e',
                  fontSize: '0.85rem',
                  marginBottom: '16px'
                }}>
                  <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px', color: '#d97706' }} />
                  <span>
                    <strong>Advertencia de pérdida:</strong> El precio de venta (${Number(formData.precio_venta).toFixed(2)}) es menor al precio de compra (${Number(formData.precio_compra).toFixed(2)}). Estarías perdiendo{' '}
                    <strong>${(Number(formData.precio_compra) - Number(formData.precio_venta)).toFixed(2)}</strong> por unidad, pero puedes guardarlo así si es intencional (ej. liquidación o promoción).
                  </span>
                </div>
              )}

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={guardando}>
                  {guardando ? 'Guardando...' : 'Guardar Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
