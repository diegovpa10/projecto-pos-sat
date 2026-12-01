import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Users, Plus, Edit2, Trash2, Search, AlertCircle, CheckCircle2, X, Lock } from 'lucide-react';

export default function ClientesView() {
  const { puedeEliminar } = useAuth();
  const [clientes, setClientes] = useState([]);
  const [regimenes, setRegimenes] = useState([]);
  const [usos, setUsos] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  // Modal Crear/Editar
  const [modalAbierto, setModalAbierto] = useState(false);
  const [clienteEditando, setClienteEditando] = useState(null);
  const [formData, setFormData] = useState({
    rfc: '',
    razon_social: '',
    codigo_postal: '',
    regimen_fiscal_codigo: '601',
    uso_cfdi_codigo: 'G03',
    num_registro_tributario: '',
    email: ''
  });
  const [errorModal, setErrorModal] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cargarClientes();
    cargarCatalogos();
  }, []);

  const cargarClientes = async () => {
    setCargando(true);
    try {
      const res = await api.getClientes();
      if (res.ok) setClientes(res.data);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const cargarCatalogos = async () => {
    try {
      const [resReg, resUsos] = await Promise.all([
        api.getRegimenesFiscales(),
        api.getUsosCFDI()
      ]);
      if (resReg.ok) setRegimenes(resReg.data);
      if (resUsos.ok) setUsos(resUsos.data);
    } catch (err) {
      console.error('Error cargando catálogos SAT:', err);
    }
  };

  const abrirModalNuevo = () => {
    setClienteEditando(null);
    setFormData({
      rfc: '',
      razon_social: '',
      codigo_postal: '',
      regimen_fiscal_codigo: regimenes[0]?.codigo || '601',
      uso_cfdi_codigo: usos[0]?.codigo || 'G03',
      num_registro_tributario: '',
      email: ''
    });
    setErrorModal('');
    setModalAbierto(true);
  };

  const abrirModalEditar = (c) => {
    setClienteEditando(c);
    setFormData({
      rfc: c.rfc,
      razon_social: c.razon_social,
      codigo_postal: c.codigo_postal,
      regimen_fiscal_codigo: c.regimen_fiscal_codigo,
      uso_cfdi_codigo: c.uso_cfdi_codigo,
      num_registro_tributario: c.num_registro_tributario || '',
      email: c.email || ''
    });
    setErrorModal('');
    setModalAbierto(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setErrorModal('');
    try {
      if (clienteEditando) {
        await api.actualizarCliente(clienteEditando.id, formData);
        setMensaje({ tipo: 'success', texto: 'Cliente actualizado exitosamente.' });
      } else {
        await api.crearCliente(formData);
        setMensaje({ tipo: 'success', texto: 'Cliente registrado con validación SAT exitosa.' });
      }
      setModalAbierto(false);
      cargarClientes();
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id, nombre) => {
    if (!window.confirm(`¿Seguro que deseas dar de baja lógicamente al cliente '${nombre}'?`)) return;
    try {
      await api.eliminarCliente(id);
      setMensaje({ tipo: 'success', texto: 'Cliente dado de baja.' });
      cargarClientes();
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

  const clientesFiltrados = clientes.filter(c => 
    c.razon_social.toLowerCase().includes(busqueda.toLowerCase()) ||
    c.rfc.toLowerCase().includes(busqueda.toLowerCase()) ||
    (c.email && c.email.toLowerCase().includes(busqueda.toLowerCase()))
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
            <h2 className="card-title">Directorio de Clientes Receptores</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Catálogo de clientes con validación fiscal de RFC y régimen según SAT CFDI 4.0
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ position: 'relative', width: '260px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '9px', color: '#94a3b8' }} />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '32px' }}
                placeholder="Buscar por RFC o Razón Social..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <button className="btn btn-primary" onClick={abrirModalNuevo}>
              <Plus size={16} /> Nuevo Cliente
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Razón Social / Nombre</th>
                <th>RFC</th>
                <th>Código Postal</th>
                <th>Régimen Fiscal</th>
                <th>Uso CFDI</th>
                <th>Correo Facturación</th>
                <th>Estatus</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '30px' }}>Cargando clientes...</td></tr>
              ) : clientesFiltrados.length === 0 ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>No hay clientes registrados.</td></tr>
              ) : (
                clientesFiltrados.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.razon_social}</strong></td>
                    <td><span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{c.rfc}</span></td>
                    <td>{c.codigo_postal}</td>
                    <td><span title={c.regimen_descripcion}>[{c.regimen_fiscal_codigo}] {c.regimen_descripcion?.slice(0, 25)}...</span></td>
                    <td><span title={c.uso_descripcion}>[{c.uso_cfdi_codigo}]</span></td>
                    <td>{c.email || '—'}</td>
                    <td>
                      <span className={`badge ${c.estatus === 'ACTIVO' ? 'badge-success' : 'badge-danger'}`}>
                        {c.estatus}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        <button className="btn btn-sm btn-secondary btn-icon" onClick={() => abrirModalEditar(c)}>
                          <Edit2 size={14} />
                        </button>
                        {puedeEliminar ? (
                          <button className="btn btn-sm btn-secondary btn-icon" style={{ color: '#ef4444' }} title="Dar de baja cliente" onClick={() => handleEliminar(c.id, c.razon_social)}>
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <button className="btn btn-sm btn-secondary btn-icon" style={{ color: '#94a3b8', cursor: 'not-allowed', opacity: 0.35 }} title="Baja de cliente restringida a Supervisores y Administradores" disabled>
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

      {/* MODAL CREAR / EDITAR CLIENTE */}
      {modalAbierto && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {clienteEditando ? 'Editar Cliente' : 'Registrar Nuevo Cliente'}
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
                  <label className="form-label">RFC (Física 13, Moral 12 o Genérico):</label>
                  <input
                    type="text"
                    maxLength={13}
                    className="form-input"
                    placeholder="Ej. GODE561231GR8 o XAXX010101000"
                    value={formData.rfc}
                    onChange={(e) => setFormData({ ...formData, rfc: e.target.value.toUpperCase() })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Código Postal Fiscal (5 dígitos):</label>
                  <input
                    type="text"
                    maxLength={5}
                    className="form-input"
                    placeholder="Ej. 06000"
                    value={formData.codigo_postal}
                    onChange={(e) => setFormData({ ...formData, codigo_postal: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Nombre o Razón Social:</label>
                <input
                  type="text"
                  maxLength={150}
                  className="form-input"
                  placeholder="Ej. UNIVERSIDAD ROBOTICA DE EXCELENCIA SA DE CV"
                  value={formData.razon_social}
                  onChange={(e) => setFormData({ ...formData, razon_social: e.target.value.toUpperCase() })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Régimen Fiscal (SAT):</label>
                  <select
                    className="form-select"
                    value={formData.regimen_fiscal_codigo}
                    onChange={(e) => setFormData({ ...formData, regimen_fiscal_codigo: e.target.value })}
                    required
                  >
                    {regimenes.map(r => (
                      <option key={r.codigo} value={r.codigo}>[{r.codigo}] {r.descripcion}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Uso de CFDI Preferente:</label>
                  <select
                    className="form-select"
                    value={formData.uso_cfdi_codigo}
                    onChange={(e) => setFormData({ ...formData, uso_cfdi_codigo: e.target.value })}
                    required
                  >
                    {usos.map(u => (
                      <option key={u.codigo} value={u.codigo}>[{u.codigo}] {u.descripcion}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Correo Electrónico (para envío de XML y PDF):</label>
                  <input
                    type="email"
                    maxLength={120}
                    className="form-input"
                    placeholder="facturacion@empresa.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Num. Reg. Tributario (Extranjeros opcional):</label>
                  <input
                    type="text"
                    maxLength={40}
                    className="form-input"
                    placeholder="Opcional"
                    value={formData.num_registro_tributario}
                    onChange={(e) => setFormData({ ...formData, num_registro_tributario: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={guardando}>
                  {guardando ? 'Guardando...' : 'Guardar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
