import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { ShieldAlert, Eye, Search, Filter, X } from 'lucide-react';

export default function BitacoraView() {
  const [logs, setLogs] = useState([]);
  const [tablaFiltro, setTablaFiltro] = useState('');
  const [operacionFiltro, setOperacionFiltro] = useState('');
  const [cargando, setCargando] = useState(true);
  const [modalDetalle, setModalDetalle] = useState(null);

  useEffect(() => {
    cargarLogs();
  }, [tablaFiltro, operacionFiltro]);

  const cargarLogs = async () => {
    setCargando(true);
    try {
      let params = '?limite=150';
      if (tablaFiltro) params += `&tabla=${tablaFiltro}`;
      if (operacionFiltro) params += `&operacion=${operacionFiltro}`;
      const res = await api.getBitacora(params);
      if (res.ok) setLogs(res.data);
    } catch (err) {
      console.error('Error cargando bitácora:', err);
    } finally {
      setCargando(false);
    }
  };

  const getOperacionBadge = (op) => {
    switch (op) {
      case 'INSERT': return 'badge-success';
      case 'UPDATE': return 'badge-info';
      case 'SOFT_DELETE':
      case 'CANCEL': return 'badge-danger';
      case 'LOGIN': return 'badge-warning';
      default: return 'badge-secondary';
    }
  };

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Bitácora de Auditoría del Sistema</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Registro inmutable de transacciones críticas, inserciones, modificaciones y cancelaciones
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <select
              className="form-select"
              style={{ width: '180px' }}
              value={tablaFiltro}
              onChange={(e) => setTablaFiltro(e.target.value)}
            >
              <option value="">Todas las tablas</option>
              <option value="facturas_cfdi">Facturas CFDI</option>
              <option value="ventas">Ventas</option>
              <option value="clientes">Clientes</option>
              <option value="productos_servicios">Productos</option>
              <option value="usuarios_empleados">Usuarios / Sesión</option>
            </select>

            <select
              className="form-select"
              style={{ width: '160px' }}
              value={operacionFiltro}
              onChange={(e) => setOperacionFiltro(e.target.value)}
            >
              <option value="">Todas las operaciones</option>
              <option value="INSERT">INSERT</option>
              <option value="UPDATE">UPDATE</option>
              <option value="SOFT_DELETE">SOFT_DELETE</option>
              <option value="CANCEL">CANCEL</option>
              <option value="LOGIN">LOGIN</option>
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Fecha y Hora</th>
                <th>Usuario</th>
                <th>Tabla Afectada</th>
                <th>Operación</th>
                <th style={{ textAlign: 'center' }}>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '30px' }}>Consultando auditoría...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>No hay registros de auditoría que coincidan.</td></tr>
              ) : (
                logs.map(log => (
                  <tr key={log.id}>
                    <td><span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>#{log.id}</span></td>
                    <td>{new Date(log.fecha_hora).toLocaleString('es-MX')}</td>
                    <td>
                      <strong>{log.usuario_nombre || 'Sistema'}</strong>
                      {log.usuario_rol && <span style={{ fontSize: '0.7rem', color: '#64748b', display: 'block' }}>({log.usuario_rol})</span>}
                    </td>
                    <td><span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{log.tabla_modificada}</span></td>
                    <td>
                      <span className={`badge ${getOperacionBadge(log.operacion)}`}>
                        {log.operacion}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        className="btn btn-sm btn-secondary"
                        onClick={() => setModalDetalle(log)}
                      >
                        <Eye size={14} /> Inspeccionar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalDetalle && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                Detalle de Auditoría #{modalDetalle.id} - {modalDetalle.operacion}
              </h3>
              <button className="btn btn-sm btn-icon" onClick={() => setModalDetalle(null)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ fontSize: '0.825rem', color: '#64748b', marginBottom: '16px' }}>
              <strong>Tabla:</strong> {modalDetalle.tabla_modificada} | <strong>Usuario:</strong> {modalDetalle.usuario_nombre || 'N/A'} | <strong>Fecha:</strong> {new Date(modalDetalle.fecha_hora).toLocaleString('es-MX')}
            </div>

            {modalDetalle.datos_anteriores && (
              <div style={{ marginBottom: '14px' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#dc2626' }}>DATOS ANTERIORES:</span>
                <pre style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  padding: '10px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  overflowX: 'auto',
                  marginTop: '4px'
                }}>
                  {JSON.stringify(modalDetalle.datos_anteriores, null, 2)}
                </pre>
              </div>
            )}

            {modalDetalle.datos_nuevos && (
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#16a34a' }}>DATOS NUEVOS / REGISTRADOS:</span>
                <pre style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  padding: '10px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  overflowX: 'auto',
                  marginTop: '4px'
                }}>
                  {JSON.stringify(modalDetalle.datos_nuevos, null, 2)}
                </pre>
              </div>
            )}

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModalDetalle(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
