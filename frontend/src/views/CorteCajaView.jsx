import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { DollarSign, Receipt, CreditCard, Calendar, CheckCircle2, AlertCircle, FileSpreadsheet } from 'lucide-react';

export default function CorteCajaView() {
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [datosCorte, setDatosCorte] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    cargarCorte();
  }, [fecha]);

  const cargarCorte = async () => {
    setCargando(true);
    try {
      const res = await api.getCorteCaja(fecha);
      if (res.ok) setDatosCorte(res.data);
    } catch (err) {
      console.error('Error al obtener corte de caja:', err);
    } finally {
      setCargando(false);
    }
  };

  const resumen = datosCorte?.resumen || {};
  const formasPago = datosCorte?.desglose_formas_pago || [];

  const exportarExcelCSV = () => {
    if (!datosCorte) return;
    const lineas = [
      ['CORTE DE CAJA Y CIERRE DE TURNO - SISTEMA POS SAT'],
      ['Fecha del corte:', fecha],
      ['Generado el:', new Date().toLocaleString('es-MX')],
      [],
      ['RESUMEN FINANCIERO'],
      ['Métrica', 'Importe / Cantidad'],
      ['Total Vendido (MXN)', Number(resumen.total_acumulado || 0).toFixed(2)],
      ['Subtotal Acumulado (MXN)', Number(resumen.subtotal_acumulado || 0).toFixed(2)],
      ['IVA Trasladado 16% (MXN)', Number(resumen.iva_acumulado || 0).toFixed(2)],
      ['Total Tickets Emitidos', resumen.total_ventas || 0],
      ['Facturas CFDI 4.0 Timbradas', resumen.total_facturadas || 0],
      ['Tickets Pendientes de Facturación', resumen.total_pendientes || 0],
      ['Comprobantes Cancelados', resumen.total_canceladas || 0],
      [],
      ['DESGLOSE POR FORMA DE PAGO (SAT)'],
      ['Clave SAT', 'Forma de Pago', 'No. Transacciones', 'Total Recaudado (MXN)']
    ];

    formasPago.forEach(fp => {
      lineas.push([
        fp.forma_pago_codigo,
        fp.forma_pago_nombre,
        fp.cantidad_transacciones,
        Number(fp.total).toFixed(2)
      ]);
    });

    const csvContent = '\uFEFF' + lineas.map(row => row.map(v => `"${String(v !== undefined && v !== null ? v : '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Corte_Caja_${fecha}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 className="card-title">Corte de Caja y Cierre de Turno</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Resumen acumulado de ventas, desglose de impuestos y formas de pago
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={18} color="#64748b" />
              <input
                type="date"
                className="form-input"
                style={{ width: '150px' }}
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <button
              className="btn btn-sm btn-secondary"
              style={{ background: '#059669', color: '#ffffff', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              onClick={exportarExcelCSV}
              title="Descargar reporte en formato CSV compatible con Excel"
            >
              <FileSpreadsheet size={16} />
              Exportar Excel (CSV)
            </button>
          </div>
        </div>
      </div>

      {cargando ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
          Calculando corte de caja...
        </div>
      ) : (
        <>
          {/* TARJETAS DE ESTADÍSTICAS */}
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-icon" style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}>
                <DollarSign size={24} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>TOTAL VENDIDO</span>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
                  ${Number(resumen.total_acumulado || 0).toFixed(2)}
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon" style={{ backgroundColor: '#f0fdf4', color: '#16a34a' }}>
                <Receipt size={24} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>TOTAL TICKETS</span>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
                  {resumen.total_ventas || 0}
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
                <CheckCircle2 size={24} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>FACTURADAS</span>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
                  {resumen.total_facturadas || 0}
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon" style={{ backgroundColor: '#f1f5f9', color: '#475569' }}>
                <AlertCircle size={24} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>IVA TRASLADADO (16%)</span>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
                  ${Number(resumen.iva_acumulado || 0).toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* DESGLOSE POR FORMA DE PAGO */}
          <div className="card">
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CreditCard size={18} color="#2563eb" />
              Desglose de Ingresos por Forma de Pago SAT
            </h3>

            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Código SAT</th>
                    <th>Forma de Pago</th>
                    <th>Transacciones</th>
                    <th>Total Recaudado</th>
                    <th>Participación</th>
                  </tr>
                </thead>
                <tbody>
                  {formasPago.length === 0 ? (
                    <tr><td colSpan="5" style={{ textAlign: 'center', padding: '20px', color: '#94a3b8' }}>No se registraron ventas en esta fecha.</td></tr>
                  ) : (
                    formasPago.map(fp => {
                      const totalGeneral = Number(resumen.total_acumulado || 1);
                      const porcentaje = ((Number(fp.total) / totalGeneral) * 100).toFixed(1);
                      return (
                        <tr key={fp.forma_pago_codigo}>
                          <td><span className="badge badge-info">{fp.forma_pago_codigo}</span></td>
                          <td><strong>{fp.forma_pago_nombre}</strong></td>
                          <td>{fp.cantidad_transacciones}</td>
                          <td><strong style={{ color: '#16a34a' }}>${Number(fp.total).toFixed(2)}</strong></td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <div style={{ width: '80px', height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                                <div style={{ width: `${porcentaje}%`, height: '100%', background: '#2563eb' }}></div>
                              </div>
                              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{porcentaje}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
