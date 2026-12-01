import React, { useState } from 'react';
import { useAuth } from './context/AuthContext';
import LoginView from './views/LoginView';
import PosView from './views/PosView';
import FacturacionView from './views/FacturacionView';
import ClientesView from './views/ClientesView';
import ProductosView from './views/ProductosView';
import ProveedoresView from './views/ProveedoresView';
import CategoriasView from './views/CategoriasView';
import CorteCajaView from './views/CorteCajaView';
import BitacoraView from './views/BitacoraView';
import ConfiguracionView from './views/ConfiguracionView';

import { 
  ShoppingCart, FileText, Users, Package, Truck, Layers, 
  DollarSign, ShieldAlert, Settings, LogOut, ShieldCheck, Lock, CheckCircle2
} from 'lucide-react';

export default function App() {
  const { 
    usuario, token, cargando, cerrarSesion,
    rol, esAdmin, esSupervisor, esCajero, puedeAuditar, puedeConfigurar 
  } = useAuth();
  const [vistaActual, setVistaActual] = useState('pos');

  if (cargando) {
    return (
      <div style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0f172a',
        color: '#38bdf8',
        fontSize: '1.2rem',
        fontWeight: 600
      }}>
        Cargando Sistema POS SAT...
      </div>
    );
  }

  if (!token || !usuario) {
    return <LoginView />;
  }

  const getInfoRol = () => {
    switch (rol) {
      case 'ADMIN':
        return {
          etiqueta: 'ADMINISTRADOR',
          icono: '👑',
          descripcion: 'Acceso y Control Total',
          bgBadge: '#fef3c7',
          colorBadge: '#92400e',
          bordeBadge: '#fde68a'
        };
      case 'SUPERVISOR':
        return {
          etiqueta: 'SUPERVISOR',
          icono: '🛡️',
          descripcion: 'Operación, Turnos y Cancelación SAT',
          bgBadge: '#eff6ff',
          colorBadge: '#1e40af',
          bordeBadge: '#bfdbfe'
        };
      case 'CAJERO':
      default:
        return {
          etiqueta: 'CAJERO',
          icono: '🛒',
          descripcion: 'Punto de Venta y Facturación',
          bgBadge: '#f0fdf4',
          colorBadge: '#166534',
          bordeBadge: '#bbf7d0'
        };
    }
  };

  const infoRol = getInfoRol();

  const renderizarVista = () => {
    switch (vistaActual) {
      case 'pos': return <PosView />;
      case 'facturacion': return <FacturacionView />;
      case 'clientes': return <ClientesView />;
      case 'productos': return <ProductosView />;
      case 'proveedores': return <ProveedoresView />;
      case 'categorias': return <CategoriasView />;
      case 'corte': return <CorteCajaView />;
      case 'bitacora': 
        if (!puedeAuditar) {
          return (
            <div className="card" style={{ maxWidth: '600px', margin: '40px auto', textAlign: 'center', padding: '45px 24px' }}>
              <div style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px'
              }}>
                <ShieldAlert size={36} />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
                Acceso Restringido a Bitácora
              </h2>
              <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '20px' }}>
                Tu perfil actual es <strong style={{ color: '#166534' }}>{infoRol.icono} {infoRol.etiqueta}</strong>. La auditoría de eventos e historial de transacciones críticas requiere permisos de <strong>Supervisor</strong> o <strong>Administrador General</strong>.
              </p>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#f8fafc', padding: '8px 16px', borderRadius: '8px', fontSize: '0.8rem', color: '#475569', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
                <Lock size={14} color="#dc2626" />
                <span>Bloqueo automático de seguridad por Rol</span>
              </div>
              <div>
                <button className="btn btn-primary" onClick={() => setVistaActual('pos')}>
                  Volver al Punto de Venta
                </button>
              </div>
            </div>
          );
        }
        return <BitacoraView />;
      case 'configuracion': return <ConfiguracionView />;
      default: return <PosView />;
    }
  };

  const getTituloVista = () => {
    switch (vistaActual) {
      case 'pos': return 'Punto de Venta (Caja)';
      case 'facturacion': return 'Comprobantes Fiscales (CFDI 4.0)';
      case 'clientes': return 'Administración de Clientes';
      case 'productos': return 'Catálogo de Productos y Servicios';
      case 'proveedores': return 'Gestión de Proveedores';
      case 'categorias': return 'Categorías de Mercancía';
      case 'corte': return 'Corte y Cierre de Caja';
      case 'bitacora': return 'Bitácora de Auditoría';
      case 'configuracion': return 'Configuración del Emisor';
      default: return 'Sistema POS SAT';
    }
  };

  return (
    <div className="app-container">
      {/* BARRA LATERAL (SIDEBAR) */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <ShieldCheck size={28} color="#38bdf8" />
          <div>
            <h2>POS & SAT 4.0</h2>
            <span>Facturación Electrónica</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`nav-item ${vistaActual === 'pos' ? 'active' : ''}`}
            onClick={() => setVistaActual('pos')}
          >
            <ShoppingCart size={18} />
            Punto de Venta
          </button>

          <button
            className={`nav-item ${vistaActual === 'facturacion' ? 'active' : ''}`}
            onClick={() => setVistaActual('facturacion')}
          >
            <FileText size={18} />
            Facturación CFDI
          </button>

          <button
            className={`nav-item ${vistaActual === 'clientes' ? 'active' : ''}`}
            onClick={() => setVistaActual('clientes')}
          >
            <Users size={18} />
            Clientes
          </button>

          <button
            className={`nav-item ${vistaActual === 'productos' ? 'active' : ''}`}
            onClick={() => setVistaActual('productos')}
          >
            <Package size={18} />
            Productos
          </button>

          <button
            className={`nav-item ${vistaActual === 'proveedores' ? 'active' : ''}`}
            onClick={() => setVistaActual('proveedores')}
          >
            <Truck size={18} />
            Proveedores
          </button>

          <button
            className={`nav-item ${vistaActual === 'categorias' ? 'active' : ''}`}
            onClick={() => setVistaActual('categorias')}
          >
            <Layers size={18} />
            Categorías
          </button>

          <button
            className={`nav-item ${vistaActual === 'corte' ? 'active' : ''}`}
            onClick={() => setVistaActual('corte')}
          >
            <DollarSign size={18} />
            Corte de Caja
          </button>

          <button
            className={`nav-item ${vistaActual === 'bitacora' ? 'active' : ''}`}
            onClick={() => setVistaActual('bitacora')}
            style={!puedeAuditar ? { opacity: 0.75 } : {}}
          >
            <ShieldAlert size={18} />
            <span>Bitácora Auditoría</span>
            {!puedeAuditar && (
              <span style={{
                marginLeft: 'auto',
                fontSize: '0.65rem',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                padding: '2px 6px',
                borderRadius: '4px',
                fontWeight: 700
              }}>
                BLOQUEADO
              </span>
            )}
          </button>

          <button
            className={`nav-item ${vistaActual === 'configuracion' ? 'active' : ''}`}
            onClick={() => setVistaActual('configuracion')}
          >
            <Settings size={18} />
            <span>Configuración SAT</span>
            {!puedeConfigurar && (
              <span style={{
                marginLeft: 'auto',
                fontSize: '0.65rem',
                backgroundColor: '#334155',
                color: '#94a3b8',
                padding: '2px 6px',
                borderRadius: '4px',
                fontWeight: 600
              }}>
                LECTURA
              </span>
            )}
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-badge" style={{
            background: 'rgba(255,255,255,0.06)',
            padding: '10px 12px',
            borderRadius: '8px',
            width: '100%',
            marginBottom: '8px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
              <strong style={{ color: '#f8fafc', fontSize: '0.85rem' }}>{usuario.nombre || usuario.usuario}</strong>
            </div>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              backgroundColor: infoRol.bgBadge,
              color: infoRol.colorBadge,
              border: `1px solid ${infoRol.bordeBadge}`,
              fontSize: '0.7rem',
              fontWeight: 800,
              padding: '2px 8px',
              borderRadius: '9999px',
              textTransform: 'uppercase'
            }}>
              <span>{infoRol.icono}</span>
              <span>{infoRol.etiqueta}</span>
            </div>
          </div>
          <button
            className="btn btn-sm btn-icon"
            style={{ color: '#ef4444', backgroundColor: 'transparent', marginLeft: 'auto' }}
            title="Cerrar sesión"
            onClick={cerrarSesion}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* ÁREA DE CONTENIDO */}
      <main className="main-content">
        <header className="topbar">
          <div>
            <h1 className="topbar-title">{getTituloVista()}</h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '0.85rem' }}>
            {/* CHIP VISUAL DEL PERFIL EN EL TOPBAR */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: infoRol.bgBadge,
              color: infoRol.colorBadge,
              border: `1px solid ${infoRol.bordeBadge}`,
              padding: '6px 14px',
              borderRadius: '20px',
              fontSize: '0.8rem',
              fontWeight: 700
            }}>
              <span style={{ fontSize: '1rem' }}>{infoRol.icono}</span>
              <span>MODO {infoRol.etiqueta}:</span>
              <span style={{ fontWeight: 500, opacity: 0.9 }}>{infoRol.descripcion}</span>
            </div>

            <div style={{ color: '#64748b' }}>
              Usuario: <strong style={{ color: '#0f172a' }}>{usuario.usuario}</strong>
            </div>
          </div>
        </header>

        <div className="content-body">
          {renderizarVista()}
        </div>
      </main>
    </div>
  );
}
