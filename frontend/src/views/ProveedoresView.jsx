import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Truck, Plus, Edit2, Trash2, Search, AlertCircle, CheckCircle2, X, Lock } from 'lucide-react';

export default function ProveedoresView() {
  const { puedeEliminar } = useAuth();
  const [proveedores, setProveedores] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const [modalAbierto, setModalAbierto] = useState(false);
  const [provEditando, setProvEditando] = useState(null);
  const [formData, setFormData] = useState({
    rfc: '',
    nombre_comercial: '',
    contacto: '',
    telefono: '',
    email: ''
  });
  const [errorModal, setErrorModal] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cargarProveedores();
  }, []);

  const cargarProveedores = async () => {
    setCargando(true);
    try {
      const res = await api.getProveedores();
      if (res.ok) setProveedores(res.data);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const abrirModalNuevo = () => {
    setProvEditando(null);
    setFormData({ rfc: '', nombre_comercial: '', contacto: '', telefono: '', email: '' });
    setErrorModal('');
    setModalAbierto(true);
  };

  const abrirModalEditar = (p) => {
    setProvEditando(p);
    setFormData({
      rfc: p.rfc || '',
      nombre_comercial: p.nombre_comercial,
      contacto: p.contacto || '',
      telefono: p.telefono || '',
      email: p.email || ''
    });
    setErrorModal('');
    setModalAbierto(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setErrorModal('');
    try {
      if (provEditando) {
        await api.actualizarProveedor(provEditando.id, formData);
        setMensaje({ tipo: 'success', texto: 'Proveedor actualizado.' });
      } else {
        await api.crearProveedor(formData);
        setMensaje({ tipo: 'success', texto: 'Proveedor creado.' });
      }
      setModalAbierto(false);
      cargarProveedores();
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id, nombre) => {
    if (!window.confirm(`¿Dar de baja al proveedor '${nombre}'?`)) return;
    try {
      await api.eliminarProveedor(id);
      setMensaje({ tipo: 'success', texto: 'Proveedor dado de baja.' });
      cargarProveedores();
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

  const proveedoresFiltrados = proveedores.filter(p =>
    p.nombre_comercial.toLowerCase().includes(busqueda.toLowerCase()) ||
    (p.rfc && p.rfc.toLowerCase().includes(busqueda.toLowerCase()))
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
            <h2 className="card-title">Proveedores</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Registro y control de proveedores que suministran productos al POS
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ position: 'relative', width: '260px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '9px', color: '#94a3b8' }} />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '32px' }}
                placeholder="Buscar proveedor..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <button className="btn btn-primary" onClick={abrirModalNuevo}>
              <Plus size={16} /> Nuevo Proveedor
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Nombre Comercial</th>
                <th>RFC</th>
                <th>Contacto</th>
                <th>Teléfono</th>
                <th>Email</th>
                <th>Estatus</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '30px' }}>Cargando proveedores...</td></tr>
              ) : proveedoresFiltrados.length === 0 ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>No hay proveedores registrados.</td></tr>
              ) : (
                proveedoresFiltrados.map(pr => (
                  <tr key={pr.id}>
                    <td><strong>{pr.nombre_comercial}</strong></td>
                    <td><span style={{ fontFamily: 'monospace' }}>{pr.rfc || '—'}</span></td>
                    <td>{pr.contacto || '—'}</td>
                    <td>{pr.telefono || '—'}</td>
                    <td>{pr.email || '—'}</td>
                    <td>
                      <span className={`badge ${pr.estatus === 'ACTIVO' ? 'badge-success' : 'badge-danger'}`}>
                        {pr.estatus}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        <button className="btn btn-sm btn-secondary btn-icon" onClick={() => abrirModalEditar(pr)}>
                          <Edit2 size={14} />
                        </button>
                        {puedeEliminar ? (
                          <button className="btn btn-sm btn-secondary btn-icon" style={{ color: '#ef4444' }} title="Dar de baja proveedor" onClick={() => handleEliminar(pr.id, pr.nombre_comercial)}>
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <button className="btn btn-sm btn-secondary btn-icon" style={{ color: '#94a3b8', cursor: 'not-allowed', opacity: 0.35 }} title="Baja de proveedor restringida a Supervisores y Administradores" disabled>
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

      {modalAbierto && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {provEditando ? 'Editar Proveedor' : 'Nuevo Proveedor'}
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
              <div className="form-group">
                <label className="form-label">Nombre Comercial o Razón Social:</label>
                <input
                  type="text"
                  maxLength={120}
                  className="form-input"
                  placeholder="Ej. Distribuidora Mayorista SA"
                  value={formData.nombre_comercial}
                  onChange={(e) => setFormData({ ...formData, nombre_comercial: e.target.value })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">RFC (Opcional):</label>
                  <input
                    type="text"
                    maxLength={13}
                    className="form-input"
                    placeholder="Ej. DMI010101XYZ"
                    value={formData.rfc}
                    onChange={(e) => setFormData({ ...formData, rfc: e.target.value.toUpperCase() })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Persona de Contacto:</label>
                  <input
                    type="text"
                    maxLength={80}
                    className="form-input"
                    placeholder="Ej. Lic. Roberto Gómez"
                    value={formData.contacto}
                    onChange={(e) => setFormData({ ...formData, contacto: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Teléfono:</label>
                  <input
                    type="text"
                    maxLength={15}
                    className="form-input"
                    placeholder="Ej. 55-1234-5678"
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Correo Electrónico:</label>
                  <input
                    type="email"
                    maxLength={120}
                    className="form-input"
                    placeholder="proveedor@dominio.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={guardando}>
                  {guardando ? 'Guardando...' : 'Guardar Proveedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
