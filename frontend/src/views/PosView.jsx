import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { 
  ShoppingCart, Search, Plus, Minus, Trash2, CheckCircle2, 
  Receipt, FileText, Download, X, AlertCircle, Printer, Coins
} from 'lucide-react';

export default function PosView() {
  const { usuario } = useAuth();
  const [productos, setProductos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [formasPago, setFormasPago] = useState([]);
  const [metodosPago, setMetodosPago] = useState([]);
  const [categorias, setCategorias] = useState([]);

  // Estado del carrito y venta
  const [clienteId, setClienteId] = useState('');
  const [formaPago, setFormaPago] = useState('01');
  const [metodoPago, setMetodoPago] = useState('PUE');
  const [montoRecibido, setMontoRecibido] = useState('');
  const [generarFactura, setGenerarFactura] = useState(false);
  const [carrito, setCarrito] = useState([]);

  // Filtros de productos
  const [busqueda, setBusqueda] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('');

  // Estados de proceso
  const [procesando, setProcesando] = useState(false);
  const [ventaCompletada, setVentaCompletada] = useState(null);
  const [ticketModal, setTicketModal] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    cargarDatosIniciales();
  }, []);

  const cargarDatosIniciales = async () => {
    try {
      const [resProd, resCli, resFp, resMp, resCat] = await Promise.all([
        api.getProductos(),
        api.getClientes(),
        api.getFormasPago(),
        api.getMetodosPago(),
        api.getCategorias()
      ]);

      if (resProd.ok) setProductos(resProd.data);
      if (resCli.ok) {
        setClientes(resCli.data);
        if (resCli.data.length > 0) {
          // Seleccionar cliente genérico por defecto si existe
          const generico = resCli.data.find(c => c.rfc === 'XAXX010101000') || resCli.data[0];
          setClienteId(generico.id);
        }
      }
      if (resFp.ok) setFormasPago(resFp.data);
      if (resMp.ok) setMetodosPago(resMp.data);
      if (resCat.ok) setCategorias(resCat.data);
    } catch (err) {
      console.error('Error al cargar datos del POS:', err);
      setError('No se pudieron cargar todos los catálogos del servidor.');
    }
  };

  const agregarAlCarrito = (producto) => {
    setCarrito(prev => {
      const existente = prev.find(item => item.id === producto.id);
      if (existente) {
        return prev.map(item => 
          item.id === producto.id 
            ? { ...item, cantidad: item.cantidad + 1 }
            : item
        );
      }
      return [...prev, {
        id: producto.id,
        codigo_interno: producto.codigo_interno,
        descripcion: producto.descripcion,
        precio_venta: Number(producto.precio_venta),
        tasa_iva: Number(producto.tasa_iva || 0.16),
        objeto_imp_codigo: producto.objeto_imp_codigo,
        cantidad: 1
      }];
    });
  };

  const cambiarCantidad = (id, delta) => {
    setCarrito(prev => prev.map(item => {
      if (item.id === id) {
        const nuevaCant = item.cantidad + delta;
        return nuevaCant > 0 ? { ...item, cantidad: nuevaCant } : null;
      }
      return item;
    }).filter(Boolean));
  };

  const eliminarDelCarrito = (id) => {
    setCarrito(prev => prev.filter(item => item.id !== id));
  };

  // Cálculos matemáticos en vivo
  const subtotal = carrito.reduce((acc, item) => acc + (item.cantidad * item.precio_venta), 0);
  const totalIva = carrito.reduce((acc, item) => {
    if (item.objeto_imp_codigo === '02') {
      return acc + (item.cantidad * item.precio_venta * item.tasa_iva);
    }
    return acc;
  }, 0);
  const total = subtotal + totalIva;

  const handleCobrarVenta = async () => {
    if (carrito.length === 0) {
      setError('El ticket no tiene productos seleccionados.');
      return;
    }
    if (!clienteId) {
      setError('Debe seleccionar un cliente receptor para la venta.');
      return;
    }

    if (formaPago === '01' && montoRecibido && Number(montoRecibido) < total) {
      setError(`El efectivo recibido ($${Number(montoRecibido).toFixed(2)}) es insuficiente para cubrir el total ($${total.toFixed(2)}).`);
      return;
    }

    setError('');
    setProcesando(true);

    try {
      const payload = {
        cliente_id: parseInt(clienteId, 10),
        forma_pago_codigo: formaPago,
        metodo_pago_codigo: metodoPago,
        generar_factura: generarFactura,
        items: carrito.map(item => ({
          producto_id: item.id,
          cantidad: item.cantidad,
          valor_unitario: item.precio_venta
        }))
      };

      const res = await api.crearVenta(payload);
      if (res.ok) {
        const clienteObj = clientes.find(c => c.id === parseInt(clienteId, 10));
        const formaPagoObj = formasPago.find(f => f.codigo === formaPago);

        const ticketData = {
          id: res.venta.id,
          fecha: new Date(),
          cajero: usuario?.nombre || usuario?.usuario || 'Cajero en turno',
          cliente: clienteObj?.razon_social || 'PÚBLICO EN GENERAL',
          clienteRfc: clienteObj?.rfc || 'XAXX010101000',
          items: [...carrito],
          subtotal,
          iva: totalIva,
          total,
          formaPagoCodigo: formaPago,
          formaPagoNombre: formaPagoObj?.descripcion || 'Efectivo',
          metodoPagoNombre: metodosPago.find(m => m.codigo === metodoPago)?.descripcion || 'PUE',
          montoRecibido: formaPago === '01' ? (Number(montoRecibido) || total) : total,
          cambio: formaPago === '01' ? Math.max(0, (Number(montoRecibido) || total) - total) : 0,
          factura: res.venta.factura
        };

        setVentaCompletada({ ...res.venta, ticketData });
        setCarrito([]);
        setMontoRecibido('');
      }
    } catch (err) {
      setError(err.message || 'Error al procesar la venta.');
    } finally {
      setProcesando(false);
    }
  };

  const descargarArchivo = async (tipo, id) => {
    try {
      const blob = tipo === 'xml' ? await api.descargarXml(id) : await api.descargarPdf(id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CFDI_${id}.${tipo}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert(`Error al descargar ${tipo.toUpperCase()}: ${err.message}`);
    }
  };

  const productosFiltrados = productos.filter(p => {
    const coincideTexto = p.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
                          p.codigo_interno.toLowerCase().includes(busqueda.toLowerCase());
    const coincideCat = !categoriaFiltro || p.categoria_id === parseInt(categoriaFiltro, 10);
    return coincideTexto && coincideCat;
  });

  return (
    <div>
      {error && (
        <div className="alert alert-danger">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button className="btn btn-sm btn-icon" onClick={() => setError('')} style={{ marginLeft: 'auto' }}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="pos-layout">
        {/* LADO IZQUIERDO: CATÁLOGO DE PRODUCTOS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', height: '100%' }}>
          <div className="card" style={{ padding: '14px', marginBottom: 0 }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={18} style={{ position: 'absolute', left: '10px', top: '9px', color: '#94a3b8' }} />
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '34px' }}
                  placeholder="Buscar por descripción o código interno..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </div>
              <select
                className="form-select"
                style={{ width: '180px' }}
                value={categoriaFiltro}
                onChange={(e) => setCategoriaFiltro(e.target.value)}
              >
                <option value="">Todas las categorías</option>
                {categorias.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>

            {/* PÍLDORAS RÁPIDAS DE CATEGORÍAS */}
            <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', marginTop: '10px', paddingBottom: '2px' }}>
              <button
                type="button"
                className={`btn btn-sm ${categoriaFiltro === '' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ borderRadius: '20px', padding: '3px 12px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                onClick={() => setCategoriaFiltro('')}
              >
                Todas ({productos.length})
              </button>
              {categorias.filter(c => c.estatus === 'ACTIVO').map(cat => {
                const cant = productos.filter(p => p.categoria_id === cat.id).length;
                const activo = categoriaFiltro === String(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`btn btn-sm ${activo ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ borderRadius: '20px', padding: '3px 12px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                    onClick={() => setCategoriaFiltro(activo ? '' : String(cat.id))}
                  >
                    {cat.nombre} ({cant})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="product-grid" style={{ flex: 1 }}>
            {productosFiltrados.map(prod => (
              <div
                key={prod.id}
                className="product-card"
                onClick={() => agregarAlCarrito(prod)}
              >
                <div>
                  <span style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: 600 }}>
                    {prod.codigo_interno}
                  </span>
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1e293b', margin: '4px 0' }}>
                    {prod.descripcion}
                  </h4>
                  <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>
                    SAT: {prod.clave_sat}
                  </span>
                </div>
                <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '1.05rem', color: '#2563eb' }}>
                    ${Number(prod.precio_venta).toFixed(2)}
                  </strong>
                  <button className="btn btn-sm btn-primary" style={{ borderRadius: '50%', width: '28px', height: '28px', padding: 0 }}>
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            ))}
            {productosFiltrados.length === 0 && (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                No se encontraron productos con ese filtro.
              </div>
            )}
          </div>
        </div>

        {/* LADO DERECHO: TICKET DE VENTA Y COBRO */}
        <div className="pos-cart">
          <div style={{ padding: '14px 16px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShoppingCart size={18} color="#2563eb" />
              Ticket de Venta
            </h3>

            {/* Selector de Cliente */}
            <div style={{ marginTop: '10px' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#475569' }}>Cliente Receptor:</label>
              <select
                className="form-select"
                style={{ fontSize: '0.8rem', padding: '6px 8px', marginTop: '3px' }}
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
              >
                {clientes.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.razon_social} ({c.rfc})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lista de Partidas */}
          <div className="pos-cart-items">
            {carrito.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 10px', color: '#94a3b8' }}>
                <Receipt size={40} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
                <p style={{ fontSize: '0.85rem' }}>El ticket está vacío.<br />Selecciona productos a la izquierda.</p>
              </div>
            ) : (
              carrito.map(item => (
                <div key={item.id} style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 0',
                  borderBottom: '1px solid #f1f5f9'
                }}>
                  <div style={{ flex: 1, paddingRight: '8px' }}>
                    <div style={{ fontSize: '0.825rem', fontWeight: 600, color: '#1e293b' }}>{item.descripcion}</div>
                    <div style={{ fontSize: '0.725rem', color: '#64748b' }}>
                      ${item.precio_venta.toFixed(2)} c/u
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button className="btn btn-secondary btn-icon" onClick={() => cambiarCantidad(item.id, -1)} style={{ padding: '2px 5px' }}>
                      <Minus size={12} />
                    </button>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, width: '22px', textAlign: 'center' }}>
                      {item.cantidad}
                    </span>
                    <button className="btn btn-secondary btn-icon" onClick={() => cambiarCantidad(item.id, 1)} style={{ padding: '2px 5px' }}>
                      <Plus size={12} />
                    </button>
                  </div>

                  <div style={{ width: '70px', textAlign: 'right', fontSize: '0.875rem', fontWeight: 700 }}>
                    ${(item.cantidad * item.precio_venta).toFixed(2)}
                  </div>

                  <button className="btn btn-sm btn-icon" onClick={() => eliminarDelCarrito(item.id)} style={{ color: '#ef4444', marginLeft: '6px' }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Opciones de Facturación y Pago */}
          <div className="pos-cart-summary">
            <div className="form-row" style={{ gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
              <div>
                <label style={{ fontSize: '0.725rem', fontWeight: 600 }}>Forma de Pago SAT:</label>
                <select
                  className="form-select"
                  style={{ fontSize: '0.775rem', padding: '4px 6px' }}
                  value={formaPago}
                  onChange={(e) => setFormaPago(e.target.value)}
                >
                  {formasPago.map(fp => (
                    <option key={fp.codigo} value={fp.codigo}>[{fp.codigo}] {fp.descripcion}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.725rem', fontWeight: 600 }}>Método SAT:</label>
                <select
                  className="form-select"
                  style={{ fontSize: '0.775rem', padding: '4px 6px' }}
                  value={metodoPago}
                  onChange={(e) => setMetodoPago(e.target.value)}
                >
                  {metodosPago.map(mp => (
                    <option key={mp.codigo} value={mp.codigo}>[{mp.codigo}] {mp.descripcion}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* CALCULADORA DE EFECTIVO Y CAMBIO */}
            {formaPago === '01' && (
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '10px',
                marginBottom: '10px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#334155', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Coins size={14} color="#16a34a" /> Efectivo Recibido:
                  </label>
                  {Number(montoRecibido) >= total && total > 0 && (
                    <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#16a34a' }}>
                      Cambio: ${(Number(montoRecibido) - total).toFixed(2)}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="form-input"
                    style={{ padding: '6px 10px', fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}
                    placeholder={`Total: $${total.toFixed(2)}`}
                    value={montoRecibido}
                    onChange={(e) => setMontoRecibido(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    style={{ fontSize: '0.725rem', padding: '4px 8px', whiteSpace: 'nowrap' }}
                    onClick={() => setMontoRecibido(total.toFixed(2))}
                  >
                    Exacto
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '4px', marginTop: '6px', flexWrap: 'wrap' }}>
                  {[50, 100, 200, 500].map(billete => (
                    <button
                      key={billete}
                      type="button"
                      className="btn btn-sm btn-secondary"
                      style={{ fontSize: '0.7rem', padding: '2px 8px', background: '#ffffff' }}
                      onClick={() => setMontoRecibido(String(billete))}
                    >
                      ${billete}
                    </button>
                  ))}
                </div>
                {montoRecibido && Number(montoRecibido) < total && total > 0 && (
                  <div style={{ fontSize: '0.725rem', color: '#dc2626', marginTop: '4px', fontWeight: 600 }}>
                    ⚠️ Falta por cubrir: ${(total - Number(montoRecibido)).toFixed(2)} MXN
                  </div>
                )}
              </div>
            )}

            {/* Switch de Timbrado Inmediato */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 10px',
              backgroundColor: generarFactura ? '#eff6ff' : '#f1f5f9',
              borderRadius: '6px',
              marginBottom: '12px'
            }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: generarFactura ? '#1d4ed8' : '#475569' }}>
                ¿Timbrar Factura CFDI 4.0 al cobrar?
              </span>
              <input
                type="checkbox"
                checked={generarFactura}
                onChange={(e) => setGenerarFactura(e.target.checked)}
                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
              />
            </div>

            {/* Totales */}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#64748b', marginBottom: '4px' }}>
              <span>Subtotal:</span>
              <strong>${subtotal.toFixed(2)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#64748b', marginBottom: '8px' }}>
              <span>IVA Trasladado (16%):</span>
              <strong>${totalIva.toFixed(2)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', marginBottom: '14px' }}>
              <span>TOTAL:</span>
              <span style={{ color: '#2563eb' }}>${total.toFixed(2)} MXN</span>
            </div>

            <button
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px', fontSize: '1rem', fontWeight: 700 }}
              disabled={carrito.length === 0 || procesando}
              onClick={handleCobrarVenta}
            >
              {procesando ? 'Procesando Venta y Factura...' : `Cobrar $${total.toFixed(2)}`}
            </button>
          </div>
        </div>
      </div>

      {/* MODAL DE ÉXITO DE VENTA Y TIMBRADO */}
      {ventaCompletada && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px', textAlign: 'center' }}>
            <div style={{ color: '#16a34a', marginBottom: '12px' }}>
              <CheckCircle2 size={54} style={{ margin: '0 auto' }} />
            </div>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 700 }}>¡Venta #{ventaCompletada.id} Registrada!</h3>
            <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '4px' }}>
              Total cobrado: <strong>${Number(ventaCompletada.total).toFixed(2)} MXN</strong>
            </p>

            {ventaCompletada.factura ? (
              <div style={{
                marginTop: '16px',
                padding: '14px',
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '8px',
                textAlign: 'left'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#166534', fontWeight: 700, fontSize: '0.9rem' }}>
                  <FileText size={18} />
                  <span>Factura Fiscal Timbrada con Éxito</span>
                </div>
                <p style={{ fontSize: '0.775rem', color: '#14532d', margin: '6px 0 0' }}>
                  <strong>Folio Fiscal (UUID):</strong><br />
                  <span style={{ fontFamily: 'monospace' }}>{ventaCompletada.factura.uuid}</span>
                </p>

                <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
                  <button
                    className="btn btn-sm btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => descargarArchivo('pdf', ventaCompletada.factura.id)}
                  >
                    <Download size={14} /> Descargar PDF
                  </button>
                  <button
                    className="btn btn-sm btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => descargarArchivo('xml', ventaCompletada.factura.id)}
                  >
                    <Download size={14} /> Descargar XML
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: '16px', padding: '12px', background: '#f8fafc', borderRadius: '8px', fontSize: '0.8rem', color: '#64748b' }}>
                Ticket generado sin factura fiscal. Puede emitirla posteriormente desde el panel de Facturación.
              </div>
            )}

            <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                className="btn btn-secondary"
                style={{ width: '100%', padding: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', background: '#f8fafc' }}
                onClick={() => setTicketModal(ventaCompletada.ticketData)}
              >
                <Printer size={16} color="#0284c7" />
                <strong>Ver e Imprimir Ticket Térmico (80mm)</strong>
              </button>

              <button
                className="btn btn-primary"
                style={{ width: '100%', padding: '10px' }}
                onClick={() => setVentaCompletada(null)}
              >
                Nueva Venta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TICKET TÉRMICO (80mm) */}
      {ticketModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '380px', padding: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>Vista Previa Ticket (80mm)</span>
              <button className="btn btn-sm btn-icon" onClick={() => setTicketModal(null)}>
                <X size={16} />
              </button>
            </div>

            {/* CONTENIDO DEL TICKET TIPO TÉRMICO */}
            <div id="ticket-termico-print" style={{
              background: '#ffffff',
              border: '1px dashed #cbd5e1',
              borderRadius: '6px',
              padding: '14px 12px',
              fontFamily: '"Courier New", Courier, monospace',
              fontSize: '0.785rem',
              color: '#0f172a',
              lineHeight: 1.35
            }}>
              <div style={{ textAlign: 'center', marginBottom: '8px' }}>
                <strong style={{ fontSize: '0.885rem', display: 'block' }}>TIENDAS Y MINISUPER DEL ESTADO SA DE CV</strong>
                <span>RFC: TME0803159K2</span><br />
                <span>Régimen: 601 General de Ley</span><br />
                <span>Sucursal Matriz • CP 28000</span>
              </div>

              <div style={{ borderTop: '1px dashed #94a3b8', margin: '6px 0' }} />

              <div style={{ fontSize: '0.725rem' }}>
                <div><strong>Ticket #:</strong> {ticketModal.id}</div>
                <div><strong>Fecha:</strong> {new Date(ticketModal.fecha).toLocaleString('es-MX')}</div>
                <div><strong>Cajero:</strong> {ticketModal.cajero}</div>
                <div><strong>Cliente:</strong> {ticketModal.cliente}</div>
                <div><strong>RFC:</strong> {ticketModal.clienteRfc}</div>
              </div>

              <div style={{ borderTop: '1px dashed #94a3b8', margin: '6px 0' }} />

              <table style={{ width: '100%', fontSize: '0.725rem', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px dashed #cbd5e1', textAlign: 'left' }}>
                    <th style={{ paddingBottom: '3px' }}>Cant</th>
                    <th style={{ paddingBottom: '3px' }}>Desc</th>
                    <th style={{ paddingBottom: '3px', textAlign: 'right' }}>P.U.</th>
                    <th style={{ paddingBottom: '3px', textAlign: 'right' }}>Tot</th>
                  </tr>
                </thead>
                <tbody>
                  {ticketModal.items.map((it, idx) => (
                    <tr key={idx}>
                      <td style={{ verticalAlign: 'top', paddingTop: '3px' }}>{it.cantidad}</td>
                      <td style={{ verticalAlign: 'top', paddingTop: '3px', paddingRight: '4px' }}>{it.descripcion}</td>
                      <td style={{ verticalAlign: 'top', paddingTop: '3px', textAlign: 'right' }}>${Number(it.precio_venta).toFixed(2)}</td>
                      <td style={{ verticalAlign: 'top', paddingTop: '3px', textAlign: 'right' }}>${(it.cantidad * it.precio_venta).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ borderTop: '1px dashed #94a3b8', margin: '6px 0' }} />

              <div style={{ fontSize: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal:</span>
                  <span>${ticketModal.subtotal.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>IVA Trasladado (16%):</span>
                  <span>${ticketModal.iva.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', fontWeight: 800, marginTop: '3px' }}>
                  <span>TOTAL:</span>
                  <span>${ticketModal.total.toFixed(2)} MXN</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '3px' }}>
                  <span>Pago ({ticketModal.formaPagoNombre}):</span>
                  <span>${ticketModal.montoRecibido.toFixed(2)}</span>
                </div>
                {ticketModal.cambio > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#166534' }}>
                    <span>Cambio Entregado:</span>
                    <span>${ticketModal.cambio.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {ticketModal.factura && (
                <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px dashed #94a3b8', textAlign: 'center', fontSize: '0.675rem' }}>
                  <strong>COMPROBANTE FISCAL CFDI 4.0</strong><br />
                  <span>UUID: {ticketModal.factura.uuid}</span><br />
                  <span>Folio: {ticketModal.factura.serie}-{ticketModal.factura.folio}</span>
                </div>
              )}

              <div style={{ textAlign: 'center', marginTop: '10px', fontSize: '0.7rem' }}>
                <strong>*** GRACIAS POR SU COMPRA ***</strong><br />
                <span>Conserve este ticket para cualquier aclaración</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
              <button
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setTicketModal(null)}
              >
                Cerrar
              </button>
              <button
                className="btn btn-primary"
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                onClick={() => window.print()}
              >
                <Printer size={16} /> Imprimir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
