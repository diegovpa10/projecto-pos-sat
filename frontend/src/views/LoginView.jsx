import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, Lock, User, AlertCircle } from 'lucide-react';

const VIDEOS_LOGIN = [
  {
    src: '/videos/contabilidad.mp4',
    etiqueta: 'Contabilidad y Control Fiscal'
  },
  {
    src: '/videos/finanzas.mp4',
    etiqueta: 'Análisis Financiero y Reportes'
  },
  {
    src: '/videos/oficina.mp4',
    etiqueta: 'Operación y Facturación CFDI 4.0'
  },
  {
    src: '/videos/negocios.mp4',
    etiqueta: 'Gestión de Negocios y Punto de Venta'
  }
];

export default function LoginView() {
  const { iniciarSesion } = useAuth();
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [videoActivo, setVideoActivo] = useState(0);
  const videoRefs = useRef([]);

  useEffect(() => {
    const currentVideo = videoRefs.current[videoActivo];
    if (currentVideo) {
      currentVideo.currentTime = 0;
      currentVideo.play().catch(() => {});
    }
  }, [videoActivo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      await iniciarSesion(usuario, password);
    } catch (err) {
      setError(err.message || 'Error de conexión con el servidor');
    } finally {
      setCargando(false);
    }
  };

  const avanzarVideo = () => {
    setVideoActivo((prev) => (prev + 1) % VIDEOS_LOGIN.length);
  };

  return (
    <div className="login-split-container">
      {/* CAPA DE VIDEOS EN BUCLE CON DIFUMINADO (ABARCA IZQUIERDA + MITAD DEL LOGIN) */}
      <div className="login-video-backdrop">
        {VIDEOS_LOGIN.map((v, idx) => (
          <video
            key={v.src}
            ref={(el) => { videoRefs.current[idx] = el; }}
            src={v.src}
            muted
            playsInline
            preload="auto"
            autoPlay={idx === 0}
            onEnded={idx === videoActivo ? avanzarVideo : undefined}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: idx === videoActivo ? 1 : 0,
              transition: 'opacity 1.2s ease-in-out',
              pointerEvents: 'none'
            }}
          />
        ))}

        {/* Capa oscura sutil para contraste del texto izquierdo */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to top, rgba(15, 23, 42, 0.86) 0%, rgba(15, 23, 42, 0.25) 55%, rgba(15, 23, 42, 0.35) 100%)'
        }} />
      </div>

      {/* MITAD IZQUIERDA: TEXTO E INDICADORES SOBRE LOS VIDEOS */}
      <div className="login-media-panel">
        <div style={{
          position: 'relative',
          zIndex: 2,
          padding: '44px',
          color: '#ffffff',
          width: '100%'
        }}>
          <div style={{
            display: 'inline-block',
            padding: '5px 14px',
            borderRadius: '999px',
            backgroundColor: 'rgba(37, 99, 235, 0.88)',
            fontSize: '0.8rem',
            fontWeight: 600,
            marginBottom: '12px',
            letterSpacing: '0.3px'
          }}>
            {VIDEOS_LOGIN[videoActivo].etiqueta}
          </div>
          <h2 style={{ fontSize: '1.85rem', fontWeight: 800, lineHeight: 1.2, marginBottom: '10px', maxWidth: '520px' }}>
            Control total de tus ventas y facturación CFDI 4.0
          </h2>
          <p style={{ fontSize: '0.95rem', color: '#e2e8f0', maxWidth: '480px', marginBottom: '20px' }}>
            Administra inventarios, clientes, timbrado ante el SAT y reportes contables en una sola plataforma segura.
          </p>

          {/* Indicadores de los 4 videos */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {VIDEOS_LOGIN.map((v, idx) => (
              <button
                key={v.src}
                type="button"
                onClick={() => setVideoActivo(idx)}
                aria-label={`Ver video ${idx + 1}`}
                style={{
                  width: videoActivo === idx ? '32px' : '12px',
                  height: '6px',
                  borderRadius: '999px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: videoActivo === idx ? '#3b82f6' : 'rgba(255,255,255,0.45)',
                  transition: 'all 0.3s ease'
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* MITAD DERECHA: LOGIN GRANDE SOBRE FONDO BLANCO DIFUMINADO */}
      <div className="login-form-panel">
        <div style={{
          maxWidth: '500px',
          width: '100%'
        }}>
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div style={{
              width: '72px',
              height: '72px',
              borderRadius: '18px',
              backgroundColor: '#eff6ff',
              color: '#2563eb',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '16px',
              boxShadow: '0 4px 14px rgba(37, 99, 235, 0.15)'
            }}>
              <ShieldCheck size={42} />
            </div>
            <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.5px' }}>
              Sistema POS & SAT
            </h1>
            <p style={{ fontSize: '1rem', color: '#475569', marginTop: '6px', fontWeight: 500 }}>
              Facturación Electrónica CFDI 4.0
            </p>
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: '22px' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>
                {error.toLowerCase().includes('inactivo')
                  ? '⛔ Acceso Bloqueado: Este empleado se encuentra en estatus INACTIVO (Dado de baja). Por seguridad del negocio, su acceso al punto de venta y al sistema fiscal está completamente inhabilitado.'
                  : error}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label className="form-label" style={{ fontSize: '0.95rem', fontWeight: 600, color: '#0f172a' }}>Usuario</label>
              <div style={{ position: 'relative' }}>
                <User size={20} style={{ position: 'absolute', left: '14px', top: '13px', color: '#64748b' }} />
                <input
                  type="text"
                  className="form-input"
                  style={{
                    paddingLeft: '44px',
                    paddingTop: '12px',
                    paddingBottom: '12px',
                    fontSize: '1rem',
                    backgroundColor: 'rgba(255, 255, 255, 0.9)'
                  }}
                  placeholder="Ej. admin, supervisor, cajero1"
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '28px' }}>
              <label className="form-label" style={{ fontSize: '0.95rem', fontWeight: 600, color: '#0f172a' }}>Contraseña</label>
              <div style={{ position: 'relative' }}>
                <Lock size={20} style={{ position: 'absolute', left: '14px', top: '13px', color: '#64748b' }} />
                <input
                  type="password"
                  className="form-input"
                  style={{
                    paddingLeft: '44px',
                    paddingTop: '12px',
                    paddingBottom: '12px',
                    fontSize: '1rem',
                    backgroundColor: 'rgba(255, 255, 255, 0.9)'
                  }}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '14px', fontSize: '1.05rem', fontWeight: 700 }}
              disabled={cargando}
            >
              {cargando ? 'Iniciando sesión...' : 'Ingresar al Sistema'}
            </button>
          </form>

          {/* SELECTOR RÁPIDO PARA PROBAR PERFILES */}
          <div style={{
            marginTop: '28px',
            padding: '18px',
            backgroundColor: 'rgba(248, 250, 252, 0.88)',
            borderRadius: '12px',
            border: '1px solid #cbd5e1'
          }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155', marginBottom: '10px', textAlign: 'center' }}>
              ⚡ Clic rápido para probar cada perfil:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                style={{ fontSize: '0.82rem', padding: '9px 12px', justifyContent: 'flex-start' }}
                onClick={() => { setUsuario('admin'); setPassword('admin123'); setError(''); }}
              >
                👑 <strong>Admin</strong> (Total)
              </button>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                style={{ fontSize: '0.82rem', padding: '9px 12px', justifyContent: 'flex-start' }}
                onClick={() => { setUsuario('supervisor'); setPassword('super123'); setError(''); }}
              >
                🛡️ <strong>Supervisor</strong>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                style={{ fontSize: '0.82rem', padding: '9px 12px', justifyContent: 'flex-start' }}
                onClick={() => { setUsuario('cajero1'); setPassword('cajero123'); setError(''); }}
              >
                🛒 <strong>Cajero 1</strong>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                style={{ fontSize: '0.82rem', padding: '9px 12px', justifyContent: 'flex-start' }}
                onClick={() => { setUsuario('inactivo'); setPassword('baja123'); setError(''); }}
              >
                ⛔ <strong>Inactivo</strong> (Baja)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
