import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Settings, Save, AlertCircle, CheckCircle2, ShieldCheck, X, Lock } from 'lucide-react';

export default function ConfiguracionView() {
  const { puedeConfigurar, rol } = useAuth();
  const [formData, setFormData] = useState({
    rfc_emisor: '',
    razon_social: '',
    codigo_postal: '',
    regimen_fiscal_codigo: '601',
    pac_url_endpoint: ''
  });
  const [regimenes, setRegimenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const [resConfig, resReg] = await Promise.all([
        api.getConfiguracionEmisor(),
        api.getRegimenesFiscales()
      ]);

      if (resConfig.ok && resConfig.data) {
        setFormData({
          rfc_emisor: resConfig.data.rfc_emisor || '',
          razon_social: resConfig.data.razon_social || '',
          codigo_postal: resConfig.data.codigo_postal || '',
          regimen_fiscal_codigo: resConfig.data.regimen_fiscal_codigo || '601',
          pac_url_endpoint: resConfig.data.pac_url_endpoint || ''
        });
      }
      if (resReg.ok) setRegimenes(resReg.data);
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await api.actualizarConfiguracionEmisor(formData);
      if (res.ok) {
        setMensaje({ tipo: 'success', texto: 'Configuración fiscal del emisor guardada con éxito.' });
      }
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.message });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div style={{ maxWidth: '800px' }}>
      {mensaje.texto && (
        <div className={`alert alert-${mensaje.tipo}`}>
          {mensaje.tipo === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{mensaje.texto}</span>
          <button className="btn btn-sm btn-icon" onClick={() => setMensaje({ tipo: '', texto: '' })} style={{ marginLeft: 'auto' }}>
            <X size={14} />
          </button>
        </div>
      )}

      {!puedeConfigurar && (
        <div className="alert alert-warning" style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', marginBottom: '16px' }}>
          <Lock size={18} style={{ flexShrink: 0 }} />
          <span><strong>Modo Solo Consulta ({rol}):</strong> No tienes privilegios para modificar los datos fiscales ni los certificados de sello digital del emisor. Esta función está reservada para el <strong>ADMINISTRADOR</strong>.</span>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Configuración Fiscal del Emisor (CFDI 4.0)</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Datos del contribuyente que emite las facturas fiscales y tickets
            </p>
          </div>
        </div>

        {cargando ? (
          <div style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>Cargando configuración...</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">RFC de la Empresa / Emisor:</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej. AAA010101AAA o XAXX010101000"
                  value={formData.rfc_emisor}
                  onChange={(e) => setFormData({ ...formData, rfc_emisor: e.target.value.toUpperCase() })}
                  disabled={!puedeConfigurar}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Código Postal de Expedición (Matriz / Sucursal):</label>
                <input
                  type="text"
                  maxLength={5}
                  className="form-input"
                  placeholder="Ej. 06000"
                  value={formData.codigo_postal}
                  onChange={(e) => setFormData({ ...formData, codigo_postal: e.target.value })}
                  disabled={!puedeConfigurar}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Nombre o Razón Social del Emisor:</label>
              <input
                type="text"
                className="form-input"
                placeholder="Ej. MI EMPRESA TIENDA SA DE CV"
                value={formData.razon_social}
                onChange={(e) => setFormData({ ...formData, razon_social: e.target.value.toUpperCase() })}
                disabled={!puedeConfigurar}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Régimen Fiscal del Emisor (SAT):</label>
              <select
                className="form-select"
                value={formData.regimen_fiscal_codigo}
                onChange={(e) => setFormData({ ...formData, regimen_fiscal_codigo: e.target.value })}
                disabled={!puedeConfigurar}
                required
              >
                {regimenes.map(r => (
                  <option key={r.codigo} value={r.codigo}>[{r.codigo}] {r.descripcion}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">URL del Servicio / PAC de Timbrado:</label>
              <input
                type="text"
                className="form-input"
                placeholder="https://sat.gob.mx/simulador"
                value={formData.pac_url_endpoint}
                onChange={(e) => setFormData({ ...formData, pac_url_endpoint: e.target.value })}
                disabled={!puedeConfigurar}
              />
              <span style={{ fontSize: '0.725rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                En entorno académico/simulador se utiliza el motor de hash criptográfico interno SHA-256.
              </span>
            </div>

            <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={guardando || !puedeConfigurar}
                style={!puedeConfigurar ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
              >
                <Save size={16} />
                {guardando ? 'Guardando...' : puedeConfigurar ? 'Guardar Configuración' : 'Guardado Bloqueado (Solo Admin)'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
