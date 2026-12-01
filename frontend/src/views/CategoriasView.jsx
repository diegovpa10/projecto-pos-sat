import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Layers, Plus, Edit2, Trash2, AlertCircle, CheckCircle2, X, Lock } from 'lucide-react';

export default function CategoriasView() {
  const { puedeEliminar } = useAuth();
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  const [modalAbierto, setModalAbierto] = useState(false);
  const [catEditando, setCatEditando] = useState(null);
  const [formData, setFormData] = useState({ nombre: '', descripcion: '' });
  const [errorModal, setErrorModal] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cargarCategorias();
  }, []);

  const cargarCategorias = async () => {
    setCargando(true);
    try {
      const res = await api.getCategorias();
      if (res.ok) setCategorias(res.data);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const abrirModalNuevo = () => {
    setCatEditando(null);
    setFormData({ nombre: '', descripcion: '' });
    setErrorModal('');
    setModalAbierto(true);
  };

  const abrirModalEditar = (c) => {
    setCatEditando(c);
    setFormData({ nombre: c.nombre, descripcion: c.descripcion || '' });
    setErrorModal('');
    setModalAbierto(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setErrorModal('');
    try {
      if (catEditando) {
        await api.actualizarCategoria(catEditando.id, formData);
        setMensaje({ tipo: 'success', texto: 'Categoría actualizada.' });
      } else {
        await api.crearCategoria(formData);
        setMensaje({ tipo: 'success', texto: 'Categoría creada.' });
      }
      setModalAbierto(false);
      cargarCategorias();
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id, nombre) => {
    if (!window.confirm(`¿Dar de baja la categoría '${nombre}'?`)) return;
    try {
      await api.eliminarCategoria(id);
      setMensaje({ tipo: 'success', texto: 'Categoría dada de baja.' });
      cargarCategorias();
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    }
  };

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
            <h2 className="card-title">Categorías de Productos</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Clasificación y agrupación interna de mercancía en el sistema
            </p>
          </div>
          <button className="btn btn-primary" onClick={abrirModalNuevo}>
            <Plus size={16} /> Nueva Categoría
          </button>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Descripción</th>
                <th>Estatus</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="4" style={{ textAlign: 'center', padding: '30px' }}>Cargando categorías...</td></tr>
              ) : categorias.length === 0 ? (
                <tr><td colSpan="4" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>No hay categorías.</td></tr>
              ) : (
                categorias.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.nombre}</strong></td>
                    <td>{c.descripcion || '—'}</td>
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
                          <button className="btn btn-sm btn-secondary btn-icon" style={{ color: '#ef4444' }} title="Dar de baja categoría" onClick={() => handleEliminar(c.id, c.nombre)}>
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <button className="btn btn-sm btn-secondary btn-icon" style={{ color: '#94a3b8', cursor: 'not-allowed', opacity: 0.35 }} title="Baja de categoría restringida a Supervisores y Administradores" disabled>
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
          <div className="modal-content" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                {catEditando ? 'Editar Categoría' : 'Nueva Categoría'}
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
                <label className="form-label">Nombre de la Categoría:</label>
                <input
                  type="text"
                  maxLength={60}
                  className="form-input"
                  placeholder="Ej. Bebidas, Abarrotes, Papelería"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Descripción (Opcional):</label>
                <textarea
                  className="form-textarea"
                  maxLength={150}
                  rows={3}
                  placeholder="Breve descripción..."
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                />
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalAbierto(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={guardando}>
                  {guardando ? 'Guardando...' : 'Guardar Categoría'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
