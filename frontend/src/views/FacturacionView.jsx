import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { 
  FileText, Download, Mail, Ban, Search, Filter, 
  AlertCircle, CheckCircle2, X, ShieldAlert, ShieldCheck, Lock, FileSpreadsheet
} from 'lucide-react';

export default function FacturacionView() {
  const { puedeCancelar, esCajero, rol } = useAuth();
  const [facturas, setFacturas] = useState([]);
  const [motivosCancelacion, setMotivosCancelacion] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [estatusFiltro, setEstatusFiltro] = useState('');
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  // Modales
  const [modalReenviar, setModalReenviar] = useState(null);
  const [emailReenvio, setEmailReenvio] = useState('');
  const [modalCancelar, setModalCancelar] = useState(null);
  const [motivoCancel, setMotivoCancel] = useState('02');
  const [uuidSustitucion, setUuidSustitucion] = useState('');
  const [errorModal, setErrorModal] = useState('');
  const [procesandoAccion, setProcesandoAccion] = useState(false);

  useEffect(() => {
    cargarFacturas();
    cargarMotivos();
  }, [estatusFiltro]);

  const cargarFacturas = async () => {
    setCargando(true);
    try {
      let params = '';
      if (estatusFiltro) params += `?estatus=${estatusFiltro}`;
      const res = await api.getFacturas(params);
      if (res.ok) setFacturas(res.data);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: 'Error al cargar facturas: ' + err.message });
    } finally {
      setCargando(false);
    }
  };

  const cargarMotivos = async () => {
    try {
      const res = await api.getMotivosCancelacion();
      if (res.ok) setMotivosCancelacion(res.data);
    } catch (err) {
      console.error('Error cargando motivos SAT:', err);
    }
  };

  const descargarArchivo = async (tipo, id, uuid) => {
    try {
      const blob = tipo === 'xml' ? await api.descargarXml(id) : await api.descargarPdf(id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CFDI_${uuid}.${tipo}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: `Error al descargar ${tipo.toUpperCase()}: ${err.message}` });
    }
  };

  const handleReenviarCorreo = async () => {
    if (!emailReenvio) return;
    setProcesandoAccion(true);
    setErrorModal('');
    try {
      const res = await api.reenviarCorreoFactura(modalReenviar.id, emailReenvio);
      if (res.ok) {
        setMensaje({ 
          tipo: 'success', 
          texto: res.mensaje,
          previewUrl: res.previewUrl 
        });
        setModalReenviar(null);
      }
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleCancelarFactura = async () => {
    if (!motivoCancel) return;
    if (motivoCancel === '01' && !uuidSustitucion.trim()) {
      setErrorModal('El motivo 01 requiere el UUID de sustitución.');
      return;
    }

    setProcesandoAccion(true);
    setErrorModal('');
    try {
      const res = await api.cancelarFactura(modalCancelar.id, {
        motivo_cancelacion_codigo: motivoCancel,
        uuid_sustitucion: uuidSustitucion.trim() || undefined
      });
      if (res.ok) {
        setMensaje({ tipo: 'success', texto: res.mensaje });
        setModalCancelar(null);
        cargarFacturas();
      }
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setProcesandoAccion(false);
    }
  };

  const exportarFacturasCSV = () => {
    if (facturasFiltradas.length === 0) return;
    const encabezados = [
      'Serie',
      'Folio',
      'Folio Fiscal (UUID)',
      'RFC Receptor',
      'Razón Social Receptor',
      'Fecha Emisión',
      'Total (MXN)',
      'Estatus SAT',
      'Correo Enviado',
      'Motivo Cancelación',
      'UUID Sustitución'
    ];

    const filas = facturasFiltradas.map(f => [
      f.serie || 'F',
      f.folio,
      f.uuid || '',
      f.receptor_rfc || '',
      f.receptor_razon_social || '',
      f.fecha_expedicion ? new Date(f.fecha_expedicion).toLocaleString('es-MX') : '',
      Number(f.total || 0).toFixed(2),
      f.estatus || '',
      f.correo_enviado ? 'SÍ' : 'NO',
      f.motivo_cancelacion_codigo || '',
      f.uuid_sustitucion || ''
    ]);

    const csvContent = '\uFEFF' + [encabezados, ...filas]
      .map(row => row.map(v => `"${String(v !== undefined && v !== null ? v : '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Reporte_Facturas_CFDI_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const facturasFiltradas = facturas.filter(f => {
    const term = busqueda.toLowerCase();
    return (
      (f.uuid && f.uuid.toLowerCase().includes(term)) ||
      (f.receptor_rfc && f.receptor_rfc.toLowerCase().includes(term)) ||
      (f.receptor_razon_social && f.receptor_razon_social.toLowerCase().includes(term)) ||
      String(f.folio).includes(term)
    );
  });

  return (
    <div>
      {mensaje.texto && (
        <div className={`alert alert-${mensaje.tipo}`}>
          {mensaje.tipo === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <div style={{ flex: 1 }}>
            <div>{mensaje.texto}</div>
            {mensaje.previewUrl && (
              <div style={{ marginTop: '6px' }}>
                <a
                  href={mensaje.previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontWeight: 700,
                    color: '#1d4ed8',
                    textDecoration: 'underline',
                    fontSize: '0.85rem'
                  }}
                >
                  🔗 Clic aquí para abrir el correo en el visor de pruebas (Ethereal) y ver los adjuntos
                </a>
              </div>
            )}
          </div>
          <button className="btn btn-sm btn-icon" onClick={() => setMensaje({ tipo: '', texto: '', previewUrl: null })} style={{ marginLeft: 'auto' }}>
            <X size={14} />
          </button>
        </div>
      )}

      {esCajero && (
        <div className="alert alert-info" style={{ marginBottom: '16px', background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' }}>
          <ShieldCheck size={18} style={{ flexShrink: 0 }} />
          <span><strong>Perfil Cajero:</strong> Tienes permisos de consulta, descarga de XML/PDF y reenvío de comprobantes por correo. La <strong>cancelación fiscal ante el SAT</strong> está deshabilitada y reservada para Supervisores y Administradores.</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Comprobantes Fiscales Digitales (CFDI 4.0)</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Gestión, descargas, reenvío y cancelación de facturas timbradas
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <div style={{ position: 'relative', width: '260px' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '9px', color: '#94a3b8' }} />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '32px' }}
                placeholder="Buscar por RFC, folio o UUID..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <select
              className="form-select"
              style={{ width: '160px' }}
              value={estatusFiltro}
              onChange={(e) => setEstatusFiltro(e.target.value)}
            >
              <option value="">Todos los estatus</option>
              <option value="TIMBRADA">Timbradas</option>
              <option value="CANCELADA">Canceladas</option>
            </select>
            <button
              className="btn btn-sm btn-secondary"
              style={{ background: '#059669', color: '#ffffff', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
              onClick={exportarFacturasCSV}
              title="Descargar listado actual de facturas en Excel CSV"
            >
              <FileSpreadsheet size={16} />
              Exportar Excel (CSV)
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Serie / Folio</th>
                <th>Folio Fiscal (UUID)</th>
                <th>Receptor</th>
                <th>Fecha Emisión</th>
                <th>Total</th>
                <th>Estatus</th>
                <th style={{ textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                    Cargando facturas...
                  </td>
                </tr>
              ) : facturasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                    No se encontraron comprobantes fiscales.
                  </td>
                </tr>
              ) : (
                facturasFiltradas.map(fact => (
                  <tr key={fact.id}>
                    <td>
                      <strong>{fact.serie || 'F'}-{fact.folio}</strong>
                    </td>
                    <td>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: '#334155' }}>
                        {fact.uuid}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{fact.receptor_razon_social}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{fact.receptor_rfc}</div>
                    </td>
                    <td>
                      <span style={{ fontSize: '0.8rem' }}>
                        {new Date(fact.fecha_expedicion).toLocaleDateString('es-MX')}
                      </span>
                    </td>
                    <td>
                      <strong>${Number(fact.total).toFixed(2)}</strong>
                    </td>
                    <td>
                      <span className={`badge ${fact.estatus === 'TIMBRADA' ? 'badge-success' : 'badge-danger'}`}>
                        {fact.estatus}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        <button
                          className="btn btn-sm btn-secondary"
                          title="Descargar PDF"
                          onClick={() => descargarArchivo('pdf', fact.id, fact.uuid)}
                        >
                          <FileText size={14} color="#dc2626" /> PDF
                        </button>
                        <button
                          className="btn btn-sm btn-secondary"
                          title="Descargar XML"
                          onClick={() => descargarArchivo('xml', fact.id, fact.uuid)}
                        >
                          <Download size={14} color="#2563eb" /> XML
                        </button>
                        <button
                          className="btn btn-sm btn-secondary"
                          title="Reenviar por correo"
                          onClick={() => {
                            setModalReenviar(fact);
                            setEmailReenvio('');
                            setErrorModal('');
                          }}
                        >
                          <Mail size={14} color="#059669" />
                        </button>
                        {fact.estatus === 'TIMBRADA' && (
                          puedeCancelar ? (
                            <button
                              className="btn btn-sm btn-secondary"
                              style={{ color: '#dc2626' }}
                              title="Cancelar Factura ante el SAT"
                              onClick={() => {
                                setModalCancelar(fact);
                                setMotivoCancel('02');
                                setUuidSustitucion('');
                                setErrorModal('');
                              }}
                            >
                              <Ban size={14} />
                            </button>
                          ) : (
                            <button
                              className="btn btn-sm btn-secondary"
                              style={{ color: '#94a3b8', cursor: 'not-allowed', opacity: 0.45 }}
                              title="Cancelación bloqueada: Solo Supervisores y Administradores pueden cancelar ante el SAT"
                              disabled
                            >
                              <Lock size={14} />
                            </button>
                          )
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

      {/* MODAL REENVIAR CORREO */}
      {modalReenviar && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Reenviar Factura por Correo</h3>
              <button className="btn btn-sm btn-icon" onClick={() => setModalReenviar(null)}>
                <X size={16} />
              </button>
            </div>

            {errorModal && (
              <div className="alert alert-danger" style={{ marginBottom: '14px' }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{errorModal}</span>
              </div>
            )}

            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '14px' }}>
              Se adjuntará el archivo <strong>XML</strong> y <strong>PDF</strong> de la factura {modalReenviar.serie}-{modalReenviar.folio}.
            </p>
            <div className="form-group">
              <label className="form-label">Correo Electrónico Destino:</label>
              <input
                type="email"
                className="form-input"
                placeholder="cliente@ejemplo.com"
                value={emailReenvio}
                onChange={(e) => setEmailReenvio(e.target.value)}
                required
              />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModalReenviar(null)}>Cancelar</button>
              <button className="btn btn-primary" onClick={handleReenviarCorreo} disabled={procesandoAccion || !emailReenvio}>
                {procesandoAccion ? 'Enviando...' : 'Enviar Comprobante'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CANCELAR FACTURA SAT */}
      {modalCancelar && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#dc2626' }}>Cancelar CFDI 4.0 ante el SAT</h3>
              <button className="btn btn-sm btn-icon" onClick={() => setModalCancelar(null)}>
                <X size={16} />
              </button>
            </div>

            {errorModal && (
              <div className="alert alert-danger" style={{ marginBottom: '14px' }}>
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                <span>{errorModal}</span>
              </div>
            )}

            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '14px' }}>
              Factura: <strong>{modalCancelar.serie}-{modalCancelar.folio}</strong> (UUID: {modalCancelar.uuid})
            </p>
            <div className="form-group">
              <label className="form-label">Motivo de Cancelación (Catálogo SAT):</label>
              <select
                className="form-select"
                value={motivoCancel}
                onChange={(e) => setMotivoCancel(e.target.value)}
              >
                {motivosCancelacion.map(m => (
                  <option key={m.codigo} value={m.codigo}>[{m.codigo}] {m.descripcion}</option>
                ))}
              </select>
            </div>

            {motivoCancel === '01' && (
              <div className="form-group">
                <label className="form-label">UUID de Sustitución (Obligatorio para motivo 01):</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"
                  value={uuidSustitucion}
                  onChange={(e) => setUuidSustitucion(e.target.value)}
                />
              </div>
            )}

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModalCancelar(null)}>Cerrar</button>
              <button className="btn btn-danger" onClick={handleCancelarFactura} disabled={procesandoAccion}>
                {procesandoAccion ? 'Procesando...' : 'Confirmar Cancelación'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
