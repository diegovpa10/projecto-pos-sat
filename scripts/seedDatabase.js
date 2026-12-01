/**
 * Script de Inserciones y Datos Semilla para Probar Cada Apartado del Sistema POS SAT CFDI 4.0
 * 
 * Apartados cubiertos:
 *  1. Configuración del Emisor SAT (configuracion_emisor_csd)
 *  2. Usuarios y Empleados (usuarios_empleados) con roles ADMIN, CAJERO y diferentes turnos/estatus
 *  3. Catálogos SAT adicionales en claves_productos_sat (UTF-8)
 *  4. Categorías de Mercancía (categorias)
 *  5. Proveedores (proveedores) con RFC válidos física/moral y datos de contacto
 *  6. Clientes Receptores (clientes) con RFC física, moral, RESICO, asalariado, extranjero y genérico
 *  7. Catálogo de Productos y Servicios (productos_servicios) con claves SAT, unidades y objetos de impuesto
 *  8. Punto de Venta / Ventas (ventas y ventas_detalle) con fechas de hoy y anteriores, diversas formas de pago (01, 03, 04, 28, 99)
 *  9. Facturación Electrónica (facturas_cfdi) generando archivos reales XML y PDF en disco, con estatus TIMBRADA y CANCELADA
 * 10. Bitácora de Auditoría (bitacora) registrando operaciones de INSERT, UPDATE, SOFT_DELETE y CANCEL
 */

const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { emitirFacturaInterna } = require('../controllers/facturas.controller');
const { registrarBitacora } = require('../utils/auditLogger');

async function seed() {
  console.log('================================================================');
  console.log('🌱 INICIANDO POBLADO DE DATOS DE PRUEBA (SISTEMA POS SAT CFDI 4.0)');
  console.log('================================================================');

  try {
    // -------------------------------------------------------------------------
    // 1. CONFIGURACIÓN DEL EMISOR SAT (configuracion_emisor_csd)
    // -------------------------------------------------------------------------
    console.log('\n[1/10] Configurando datos fiscales del Emisor...');
    const [emisorRows] = await pool.query('SELECT id FROM configuracion_emisor_csd LIMIT 1');
    if (emisorRows.length === 0) {
      await pool.query(
        `INSERT INTO configuracion_emisor_csd 
          (rfc_emisor, razon_social, codigo_postal, regimen_fiscal_codigo, pac_url_endpoint)
         VALUES (?, ?, ?, ?, ?)`,
        [
          'TME0803159K2',
          'TIENDAS Y MINISUPER DEL ESTADO SA DE CV',
          '28000',
          '601',
          'https://sat.gob.mx/simulador-cfdi40'
        ]
      );
      await registrarBitacora({
        usuario_id: 1,
        tabla_modificada: 'configuracion_emisor_csd',
        operacion: 'INSERT',
        datos_nuevos: { rfc_emisor: 'TME0803159K2', razon_social: 'TIENDAS Y MINISUPER DEL ESTADO SA DE CV', cp: '28000', regimen: '601' }
      });
      console.log('  ✔ Emisor registrado: TME0803159K2 - TIENDAS Y MINISUPER DEL ESTADO SA DE CV');
    } else {
      console.log('  ℹ Emisor ya configurado previamente (ID: ' + emisorRows[0].id + ')');
    }

    // -------------------------------------------------------------------------
    // 2. USUARIOS Y EMPLEADOS (usuarios_empleados)
    // -------------------------------------------------------------------------
    console.log('\n[2/10] Insertando usuarios y empleados para pruebas de login y roles...');
    const passCajero = await bcrypt.hash('cajero123', 10);
    const passSuper = await bcrypt.hash('super123', 10);
    const passBaja = await bcrypt.hash('baja123', 10);

    const usuariosDemo = [
      {
        nombre: 'Carlos Mendoza - Turno Matutino',
        usuario: 'cajero1',
        password_hash: passCajero,
        rol: 'CAJERO',
        estatus: 'ACTIVO'
      },
      {
        nombre: 'Sofía Ramírez - Turno Vespertino',
        usuario: 'cajera2',
        password_hash: passCajero,
        rol: 'CAJERO',
        estatus: 'ACTIVO'
      },
      {
        nombre: 'Lic. Roberto Trejo - Supervisor General',
        usuario: 'supervisor',
        password_hash: passSuper,
        rol: 'ADMIN',
        estatus: 'ACTIVO'
      },
      {
        nombre: 'Juan Pérez Castillo (Baja)',
        usuario: 'inactivo',
        password_hash: passBaja,
        rol: 'CAJERO',
        estatus: 'INACTIVO'
      }
    ];

    for (const u of usuariosDemo) {
      const [uExist] = await pool.query('SELECT id FROM usuarios_empleados WHERE usuario = ?', [u.usuario]);
      if (uExist.length === 0) {
        await pool.query(
          'INSERT INTO usuarios_empleados (nombre, usuario, password_hash, rol, estatus) VALUES (?, ?, ?, ?, ?)',
          [u.nombre, u.usuario, u.password_hash, u.rol, u.estatus]
        );
        console.log(`  ✔ Usuario agregado: ${u.usuario} (${u.rol} - ${u.estatus})`);
      } else {
        console.log(`  ℹ Usuario existente: ${u.usuario}`);
      }
    }

    // -------------------------------------------------------------------------
    // 3. CLAVES SAT COMPLEMENTARIAS (claves_productos_sat)
    // -------------------------------------------------------------------------
    console.log('\n[3/10] Verificando catálogo SAT de claves de producto...');
    const clavesSatNuevas = [
      { codigo_sat: '50131700', descripcion: 'Leche, mantequilla y productos lácteos' },
      { codigo_sat: '50181900', descripcion: 'Pan, galletas y pastelillos' },
      { codigo_sat: '50221300', descripcion: 'Harinas y granos básicos' },
      { codigo_sat: '47131800', descripcion: 'Soluciones de limpieza y desinfectantes' },
      { codigo_sat: '44122000', descripcion: 'Carpetas y suministros de oficina' },
      { codigo_sat: '81112000', descripcion: 'Servicios de telecomunicaciones y recargas' }
    ];

    for (const c of clavesSatNuevas) {
      await pool.query(
        'INSERT INTO claves_productos_sat (codigo_sat, descripcion) VALUES (?, ?) ON DUPLICATE KEY UPDATE descripcion = VALUES(descripcion)',
        [c.codigo_sat, c.descripcion]
      );
    }
    console.log(`  ✔ Claves SAT complementarias registradas/actualizadas.`);

    // -------------------------------------------------------------------------
    // 4. CATEGORÍAS (categorias)
    // -------------------------------------------------------------------------
    console.log('\n[4/10] Insertando categorías de mercancía...');
    const categoriasDemo = [
      { nombre: 'Bebidas y Refrescos', descripcion: 'Refrescos, aguas purificadas, jugos y bebidas isotónicas', estatus: 'ACTIVO' },
      { nombre: 'Botanas y Dulces', descripcion: 'Frituras, dulces, chocolates y botanas empaquetadas', estatus: 'ACTIVO' },
      { nombre: 'Lácteos y Embutidos', descripcion: 'Leches, quesos, yogures, jamón y derivados lácteos', estatus: 'ACTIVO' },
      { nombre: 'Papelería y Oficina', descripcion: 'Cuadernos, bolígrafos, resmas de papel y papelería general', estatus: 'ACTIVO' },
      { nombre: 'Servicios y Recargas', descripcion: 'Recargas telefónicas electrónicas y pagos de servicios', estatus: 'ACTIVO' },
      { nombre: 'Temporada Navideña', descripcion: 'Artículos festivos y canastas de fin de año', estatus: 'INACTIVO' }
    ];

    for (const cat of categoriasDemo) {
      const [cExist] = await pool.query('SELECT id FROM categorias WHERE nombre = ?', [cat.nombre]);
      if (cExist.length === 0) {
        const [resIns] = await pool.query(
          'INSERT INTO categorias (nombre, descripcion, estatus) VALUES (?, ?, ?)',
          [cat.nombre, cat.descripcion, cat.estatus]
        );
        await registrarBitacora({
          usuario_id: 1,
          tabla_modificada: 'categorias',
          operacion: 'INSERT',
          datos_nuevos: { id: resIns.insertId, nombre: cat.nombre, estatus: cat.estatus }
        });
        console.log(`  ✔ Categoría creada: ${cat.nombre} (${cat.estatus})`);
      } else {
        console.log(`  ℹ Categoría existente: ${cat.nombre}`);
      }
    }

    // -------------------------------------------------------------------------
    // 5. PROVEEDORES (proveedores)
    // -------------------------------------------------------------------------
    console.log('\n[5/10] Insertando proveedores con RFC SAT válidos...');
    const proveedoresDemo = [
      {
        rfc: 'BIM011108C32',
        nombre_comercial: 'Grupo Bimbo S.A.B. de C.V.',
        contacto: 'Lic. Arturo Morales',
        telefono: '55-5268-6600',
        email: 'ventas@grupobimbo.com',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'GAL8506148K6',
        nombre_comercial: 'Grupo Lala S.A.B. de C.V.',
        contacto: 'Ing. Claudia Estrada',
        telefono: '87-1759-1200',
        email: 'pedidos@grupolala.com',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'SAB8501017M2',
        nombre_comercial: 'Sabritas S. de R.L. de C.V.',
        contacto: 'Lic. Jorge Garza',
        telefono: '55-5227-5400',
        email: 'atencion@sabritas.com.mx',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'HEMM8504128N1',
        nombre_comercial: 'Manuel Hernández Martínez (Papelería)',
        contacto: 'Manuel Hernández',
        telefono: '312-314-5588',
        email: 'papeleria.hernandez@gmail.com',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'PRV900101AA1',
        nombre_comercial: 'Distribuidora En Liquidación',
        contacto: 'Roberto Solís',
        telefono: '312-555-0101',
        email: 'liquidaciones@proveedor.com',
        estatus: 'INACTIVO'
      }
    ];

    for (const p of proveedoresDemo) {
      const [pExist] = await pool.query('SELECT id FROM proveedores WHERE nombre_comercial = ?', [p.nombre_comercial]);
      if (pExist.length === 0) {
        const [resIns] = await pool.query(
          'INSERT INTO proveedores (rfc, nombre_comercial, contacto, telefono, email, estatus) VALUES (?, ?, ?, ?, ?, ?)',
          [p.rfc, p.nombre_comercial, p.contacto, p.telefono, p.email, p.estatus]
        );
        await registrarBitacora({
          usuario_id: 1,
          tabla_modificada: 'proveedores',
          operacion: 'INSERT',
          datos_nuevos: { id: resIns.insertId, rfc: p.rfc, nombre: p.nombre_comercial, estatus: p.estatus }
        });
        console.log(`  ✔ Proveedor creado: ${p.nombre_comercial} [${p.rfc}] (${p.estatus})`);
      } else {
        console.log(`  ℹ Proveedor existente: ${p.nombre_comercial}`);
      }
    }

    // -------------------------------------------------------------------------
    // 6. CLIENTES RECEPTORES (clientes)
    // -------------------------------------------------------------------------
    console.log('\n[6/10] Insertando clientes receptores (Personas Físicas, Morales, RESICO, Extranjeros)...');
    const clientesDemo = [
      {
        rfc: 'ASO980415G27',
        razon_social: 'ASESORES CORPORATIVOS Y FISCALES SA DE CV',
        codigo_postal: '06700',
        regimen_fiscal_codigo: '601',
        uso_cfdi_codigo: 'G03',
        num_registro_tributario: null,
        email: 'facturacion@asesorescorp.com.mx',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'COM2102108Z3',
        razon_social: 'COMERCIALIZADORA DEL PACIFICO SAS DE CV',
        codigo_postal: '28017',
        regimen_fiscal_codigo: '626',
        uso_cfdi_codigo: 'G01',
        num_registro_tributario: null,
        email: 'contacto@compacifico.mx',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'MERR8806201A5',
        razon_social: 'ROBERTO MENDEZ RAMOS',
        codigo_postal: '28869',
        regimen_fiscal_codigo: '626',
        uso_cfdi_codigo: 'G03',
        num_registro_tributario: null,
        email: 'roberto.mendez@gmail.com',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'PEGL951104HG2',
        razon_social: 'LUCIA PEREZ GONZALEZ',
        codigo_postal: '28000',
        regimen_fiscal_codigo: '605',
        uso_cfdi_codigo: 'S01',
        num_registro_tributario: null,
        email: 'lucia.perez95@outlook.com',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'XEXX010101000',
        razon_social: 'GLOBAL ENTERPRISES LLC',
        codigo_postal: '28000',
        regimen_fiscal_codigo: '616',
        uso_cfdi_codigo: 'S01',
        num_registro_tributario: 'US-987654321',
        email: 'accounting@globalenterprises.com',
        estatus: 'ACTIVO'
      },
      {
        rfc: 'CLI800101999',
        razon_social: 'CLIENTE DADO DE BAJA SA',
        codigo_postal: '28000',
        regimen_fiscal_codigo: '601',
        uso_cfdi_codigo: 'G01',
        num_registro_tributario: null,
        email: 'baja@cliente.com',
        estatus: 'INACTIVO'
      }
    ];

    for (const c of clientesDemo) {
      const [cExist] = await pool.query('SELECT id FROM clientes WHERE rfc = ?', [c.rfc]);
      if (cExist.length === 0) {
        const [resIns] = await pool.query(
          `INSERT INTO clientes 
            (rfc, razon_social, codigo_postal, regimen_fiscal_codigo, uso_cfdi_codigo, num_registro_tributario, email, estatus)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [c.rfc, c.razon_social, c.codigo_postal, c.regimen_fiscal_codigo, c.uso_cfdi_codigo, c.num_registro_tributario, c.email, c.estatus]
        );
        await registrarBitacora({
          usuario_id: 1,
          tabla_modificada: 'clientes',
          operacion: 'INSERT',
          datos_nuevos: { id: resIns.insertId, rfc: c.rfc, razon_social: c.razon_social, estatus: c.estatus }
        });
        console.log(`  ✔ Cliente creado: ${c.razon_social} [${c.rfc}] (${c.estatus})`);
      } else {
        console.log(`  ℹ Cliente existente: ${c.rfc} - ${c.razon_social}`);
      }
    }

    // -------------------------------------------------------------------------
    // 7. PRODUCTOS Y SERVICIOS (productos_servicios)
    // -------------------------------------------------------------------------
    console.log('\n[7/10] Insertando catálogo de productos y servicios con claves y unidades SAT...');

    // Mapeo dinámico de IDs de categorías y proveedores
    const [cats] = await pool.query('SELECT id, nombre FROM categorias');
    const getCatId = (name) => {
      const found = cats.find(c => c.nombre.toLowerCase().includes(name.toLowerCase()));
      return found ? found.id : cats[0].id;
    };

    const [provs] = await pool.query('SELECT id, nombre_comercial FROM proveedores');
    const getProvId = (name) => {
      const found = provs.find(p => p.nombre_comercial.toLowerCase().includes(name.toLowerCase()));
      return found ? found.id : provs[0].id;
    };

    const productosDemo = [
      {
        codigo_interno: 'PROD-0005',
        descripcion: 'Coca-Cola Original 600ml',
        categoria: 'Bebidas',
        proveedor: 'Coca-Cola',
        clave_sat: '50202300',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 12.00,
        precio_venta: 18.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0006',
        descripcion: 'Agua Purificada Ciel 1L',
        categoria: 'Bebidas',
        proveedor: 'Coca-Cola',
        clave_sat: '50202300',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 8.00,
        precio_venta: 14.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0007',
        descripcion: 'Papas Sabritas Clásicas Sal 45g',
        categoria: 'Botanas',
        proveedor: 'Sabritas',
        clave_sat: '50192100',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 14.00,
        precio_venta: 20.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0008',
        descripcion: 'Galletas Chokis Chocolate 76g',
        categoria: 'Botanas',
        proveedor: 'Sabritas',
        clave_sat: '50192100',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 15.00,
        precio_venta: 22.50,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0009',
        descripcion: 'Pan Blanco Bimbo Grande 680g',
        categoria: 'Abarrotes',
        proveedor: 'Bimbo',
        clave_sat: '50181900',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 36.00,
        precio_venta: 48.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0010',
        descripcion: 'Leche Entera Pasteurizada Lala 1L',
        categoria: 'Lácteos',
        proveedor: 'Lala',
        clave_sat: '50131700',
        unidad_sat: 'LTR',
        objeto_imp_codigo: '02',
        precio_compra: 21.00,
        precio_venta: 29.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0011',
        descripcion: 'Queso Panela Fresco Lala 400g',
        categoria: 'Lácteos',
        proveedor: 'Lala',
        clave_sat: '50131700',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 42.00,
        precio_venta: 58.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0012',
        descripcion: 'Azúcar Estándar Refinada 1kg',
        categoria: 'Abarrotes',
        proveedor: 'Legumbres',
        clave_sat: '50221300',
        unidad_sat: 'KGM',
        objeto_imp_codigo: '02',
        precio_compra: 22.00,
        precio_venta: 32.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0013',
        descripcion: 'Cuaderno Profesional Raya 100 Hojas',
        categoria: 'Papelería',
        proveedor: 'Manuel Hernández',
        clave_sat: '44122000',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 25.00,
        precio_venta: 42.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0014',
        descripcion: 'Bolígrafo Punto Mediano Tinta Negra',
        categoria: 'Papelería',
        proveedor: 'Manuel Hernández',
        clave_sat: '44122000',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 4.50,
        precio_venta: 8.50,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0015',
        descripcion: 'Recarga Electrónica Tiempo Aire $100',
        categoria: 'Servicios',
        proveedor: 'Diproquim',
        clave_sat: '81112000',
        unidad_sat: 'E48',
        objeto_imp_codigo: '02',
        precio_compra: 95.00,
        precio_venta: 100.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0016',
        descripcion: 'Servicio de Mantenimiento Preventivo POS',
        categoria: 'Servicios',
        proveedor: 'Diproquim',
        clave_sat: '80141600',
        unidad_sat: 'E48',
        objeto_imp_codigo: '02',
        precio_compra: 200.00,
        precio_venta: 450.00,
        tasa_iva: 0.16,
        estatus: 'ACTIVO'
      },
      {
        codigo_interno: 'PROD-0017',
        descripcion: 'Producto Descontinuado (Obsoleto)',
        categoria: 'Abarrotes',
        proveedor: 'Legumbres',
        clave_sat: '01010101',
        unidad_sat: 'H87',
        objeto_imp_codigo: '02',
        precio_compra: 5.00,
        precio_venta: 10.00,
        tasa_iva: 0.16,
        estatus: 'INACTIVO'
      }
    ];

    for (const pr of productosDemo) {
      const [prExist] = await pool.query('SELECT id FROM productos_servicios WHERE codigo_interno = ?', [pr.codigo_interno]);
      if (prExist.length === 0) {
        const catId = getCatId(pr.categoria);
        const provId = getProvId(pr.proveedor);

        const [resIns] = await pool.query(
          `INSERT INTO productos_servicios 
            (categoria_id, proveedor_id, clave_sat, unidad_sat, objeto_imp_codigo,
             codigo_interno, descripcion, precio_compra, precio_venta, tasa_iva, estatus)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            catId,
            provId,
            pr.clave_sat,
            pr.unidad_sat,
            pr.objeto_imp_codigo,
            pr.codigo_interno,
            pr.descripcion,
            pr.precio_compra,
            pr.precio_venta,
            pr.tasa_iva,
            pr.estatus
          ]
        );

        await registrarBitacora({
          usuario_id: 1,
          tabla_modificada: 'productos_servicios',
          operacion: 'INSERT',
          datos_nuevos: { id: resIns.insertId, codigo_interno: pr.codigo_interno, descripcion: pr.descripcion, estatus: pr.estatus }
        });
        console.log(`  ✔ Producto creado: [${pr.codigo_interno}] ${pr.descripcion} ($${pr.precio_venta} MXN)`);
      } else {
        console.log(`  ℹ Producto existente: ${pr.codigo_interno}`);
      }
    }

    // -------------------------------------------------------------------------
    // 8. VENTAS Y DETALLES EN PUNTO DE VENTA (ventas, ventas_detalle)
    // -------------------------------------------------------------------------
    console.log('\n[8/10] Insertando ventas representativas (Hoy y fechas anteriores, diversas formas de pago)...');

    // Obtener referencias de empleados, clientes y productos
    const [empleados] = await pool.query('SELECT id, usuario FROM usuarios_empleados');
    const getEmpId = (usr) => {
      const found = empleados.find(e => e.usuario === usr);
      return found ? found.id : empleados[0].id;
    };

    const [allClientes] = await pool.query('SELECT id, rfc FROM clientes');
    const getCliId = (rfc) => {
      const found = allClientes.find(c => c.rfc === rfc);
      return found ? found.id : allClientes[0].id;
    };

    const [allProds] = await pool.query('SELECT id, codigo_interno, precio_venta, tasa_iva FROM productos_servicios');
    const getProd = (codigo) => {
      return allProds.find(p => p.codigo_interno === codigo) || allProds[0];
    };

    // Estructura de ventas de prueba para cubrir todos los casos
    const ventasAPoblacion = [
      {
        key: 'VENTA_HOY_EFECTIVO_FACTURADA',
        empleado_id: getEmpId('cajero1'),
        cliente_id: getCliId('XAXX010101000'),
        fecha: new Date(), // Hoy
        forma_pago_codigo: '01', // Efectivo
        metodo_pago_codigo: 'PUE',
        requiere_factura: true,
        items: [
          { codigo: 'PROD-0005', cantidad: 2 }, // Coca-Cola 2x18 = 36
          { codigo: 'PROD-0007', cantidad: 1 }, // Papas 1x20 = 20
          { codigo: 'PROD-0009', cantidad: 1 }  // Pan Bimbo 1x48 = 48
        ] // Subtotal = 104, IVA = 16.64, Total = 120.64
      },
      {
        key: 'VENTA_HOY_DEBITO_FACTURADA',
        empleado_id: getEmpId('cajera2'),
        cliente_id: getCliId('MERR8806201A5'), // Roberto Méndez RESICO
        fecha: new Date(), // Hoy
        forma_pago_codigo: '28', // Tarjeta de Débito
        metodo_pago_codigo: 'PUE',
        requiere_factura: true,
        items: [
          { codigo: 'PROD-0010', cantidad: 2 }, // Leche Lala 2x29 = 58
          { codigo: 'PROD-0011', cantidad: 1 }, // Queso Panela 1x58 = 58
          { codigo: 'PROD-0008', cantidad: 2 }  // Galletas Chokis 2x22.50 = 45
        ] // Subtotal = 161.00, IVA = 25.76, Total = 186.76
      },
      {
        key: 'VENTA_HOY_CREDITO_PENDIENTE',
        empleado_id: getEmpId('cajero1'),
        cliente_id: getCliId('XAXX010101000'), // Público General
        fecha: new Date(), // Hoy
        forma_pago_codigo: '04', // Tarjeta de Crédito
        metodo_pago_codigo: 'PUE',
        requiere_factura: false, // ¡Queda PENDIENTE para que el usuario pueda facturarla manualmente!
        items: [
          { codigo: 'PROD-0013', cantidad: 1 }, // Cuaderno 1x42 = 42
          { codigo: 'PROD-0014', cantidad: 2 }  // Bolígrafo 2x8.50 = 17
        ] // Subtotal = 59.00, IVA = 9.44, Total = 68.44
      },
      {
        key: 'VENTA_HOY_TRANSFERENCIA_FACTURADA',
        empleado_id: getEmpId('supervisor'),
        cliente_id: getCliId('ASO980415G27'), // Asesores Corporativos SA (Persona Moral)
        fecha: new Date(), // Hoy
        forma_pago_codigo: '03', // Transferencia
        metodo_pago_codigo: 'PUE',
        requiere_factura: true,
        items: [
          { codigo: 'PROD-0016', cantidad: 2 }, // Mantenimiento POS 2x450 = 900
          { codigo: 'PROD-0015', cantidad: 5 }  // Recargas 5x100 = 500
        ] // Subtotal = 1400.00, IVA = 224.00, Total = 1624.00
      },
      {
        key: 'VENTA_HOY_EFECTIVO_PENDIENTE',
        empleado_id: getEmpId('cajera2'),
        cliente_id: getCliId('PEGL951104HG2'), // Lucía Pérez
        fecha: new Date(), // Hoy
        forma_pago_codigo: '01', // Efectivo
        metodo_pago_codigo: 'PUE',
        requiere_factura: false, // PENDIENTE de facturación
        items: [
          { codigo: 'PROD-0006', cantidad: 1 }, // Agua Ciel 1x14 = 14
          { codigo: 'PROD-0008', cantidad: 1 }  // Galletas Chokis 1x22.50 = 22.50
        ] // Subtotal = 36.50, IVA = 5.84, Total = 42.34
      },
      {
        key: 'VENTA_AYER_DEBITO_FACTURADA',
        empleado_id: getEmpId('cajero1'),
        cliente_id: getCliId('COM2102108Z3'), // Comercializadora del Pacífico
        fecha: new Date(Date.now() - 86400000), // Ayer
        forma_pago_codigo: '28', // Tarjeta Débito
        metodo_pago_codigo: 'PUE',
        requiere_factura: true,
        items: [
          { codigo: 'PROD-0010', cantidad: 4 }, // Leche Lala 4x29 = 116
          { codigo: 'PROD-0012', cantidad: 2 }  // Azúcar 2x32 = 64
        ] // Subtotal = 180.00, IVA = 28.80, Total = 208.80
      },
      {
        key: 'VENTA_AYER_PPD_PARA_CANCELAR',
        empleado_id: getEmpId('cajero1'),
        cliente_id: getCliId('XEXX010101000'), // Extranjero Global
        fecha: new Date(Date.now() - 86400000 * 2), // Hace 2 días
        forma_pago_codigo: '99', // Por definir
        metodo_pago_codigo: 'PPD', // Parcialidades / Diferido
        requiere_factura: true,
        cancelar_despues: true, // ¡Para probar factura CANCELADA ante el SAT!
        items: [
          { codigo: 'PROD-0016', cantidad: 1 }  // Servicio Soporte 1x450 = 450
        ] // Subtotal = 450.00, IVA = 72.00, Total = 522.00
      }
    ];

    const facturasParaEmitir = [];

    for (const vData of ventasAPoblacion) {
      // Calcular subtotales e impuestos
      let subtotal = 0;
      let iva = 0;
      const detalleProcesado = [];

      for (const item of vData.items) {
        const prod = getProd(item.codigo);
        const precioUnitario = Number(prod.precio_venta);
        const imp = Number((precioUnitario * item.cantidad).toFixed(2));
        const ivaLinea = Number((imp * Number(prod.tasa_iva)).toFixed(2));

        subtotal += imp;
        iva += ivaLinea;

        detalleProcesado.push({
          producto_id: prod.id,
          cantidad: item.cantidad,
          valor_unitario: precioUnitario,
          importe: imp,
          iva_trasladado: ivaLinea
        });
      }

      subtotal = Number(subtotal.toFixed(2));
      iva = Number(iva.toFixed(2));
      const total = Number((subtotal + iva).toFixed(2));

      // Insertar venta
      const [resVenta] = await pool.query(
        `INSERT INTO ventas 
          (empleado_id, cliente_id, fecha, forma_pago_codigo, metodo_pago_codigo, subtotal, iva, total, estatus_facturacion)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDIENTE')`,
        [
          vData.empleado_id,
          vData.cliente_id,
          vData.fecha,
          vData.forma_pago_codigo,
          vData.metodo_pago_codigo,
          subtotal,
          iva,
          total
        ]
      );

      const ventaId = resVenta.insertId;

      // Insertar detalle
      for (const d of detalleProcesado) {
        await pool.query(
          `INSERT INTO ventas_detalle 
            (venta_id, producto_id, cantidad, valor_unitario, importe, iva_trasladado)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [ventaId, d.producto_id, d.cantidad, d.valor_unitario, d.importe, d.iva_trasladado]
        );
      }

      await registrarBitacora({
        usuario_id: vData.empleado_id,
        tabla_modificada: 'ventas',
        operacion: 'INSERT',
        datos_nuevos: { id: ventaId, total, forma_pago: vData.forma_pago_codigo }
      });

      console.log(`  ✔ Venta registrada: Ticket #${ventaId} - Total: $${total} MXN (Forma: ${vData.forma_pago_codigo}, Método: ${vData.metodo_pago_codigo})`);

      if (vData.requiere_factura) {
        facturasParaEmitir.push({
          ventaId,
          cancelarDespues: !!vData.cancelar_despues
        });
      }
    }

    // -------------------------------------------------------------------------
    // 9. FACTURACIÓN ELECTRÓNICA CFDI 4.0 (facturas_cfdi)
    // -------------------------------------------------------------------------
    console.log('\n[9/10] Timbrando facturas CFDI 4.0 con generación de XML y PDF...');
    for (const f of facturasParaEmitir) {
      try {
        const resultadoFactura = await emitirFacturaInterna({ ventaId: f.ventaId, usuarioId: 1 });
        console.log(`  ✔ Factura Timbrada: Folio F-${resultadoFactura.folio} (UUID: ${resultadoFactura.uuid}) -> Venta #${f.ventaId}`);

        // Si esta factura debe simular una cancelación SAT
        if (f.cancelarDespues) {
          const motivoSAT = '02'; // Comprobante emitido con errores sin relación
          await pool.query(
            `UPDATE facturas_cfdi 
             SET estatus = 'CANCELADA', motivo_cancelacion_codigo = ?
             WHERE id = ?`,
            [motivoSAT, resultadoFactura.facturaId]
          );
          await pool.query('UPDATE ventas SET estatus_facturacion = "CANCELADA" WHERE id = ?', [f.ventaId]);

          await registrarBitacora({
            usuario_id: 1,
            tabla_modificada: 'facturas_cfdi',
            operacion: 'CANCEL',
            datos_anteriores: { id: resultadoFactura.facturaId, estatus: 'TIMBRADA' },
            datos_nuevos: { id: resultadoFactura.facturaId, estatus: 'CANCELADA', motivo_cancelacion_codigo: motivoSAT }
          });
          console.log(`  ⚠ Factura Folio F-${resultadoFactura.folio} marcada como CANCELADA (Motivo SAT: 02 - Comprobante emitido con errores sin relación)`);
        }
      } catch (errFact) {
        console.error(`  ❌ Error al emitir factura para venta #${f.ventaId}:`, errFact.message);
      }
    }

    // -------------------------------------------------------------------------
    // 10. AUDITORÍA ADICIONAL (bitacora)
    // -------------------------------------------------------------------------
    console.log('\n[10/10] Verificando y agregando bitácora de eventos para auditoría...');
    const eventosAuditoriaExtra = [
      {
        usuario_id: getEmpId('supervisor'),
        tabla_modificada: 'productos_servicios',
        operacion: 'UPDATE',
        datos_anteriores: { codigo_interno: 'PROD-0005', precio_venta: 16.00 },
        datos_nuevos: { codigo_interno: 'PROD-0005', precio_venta: 18.00 }
      },
      {
        usuario_id: 1,
        tabla_modificada: 'productos_servicios',
        operacion: 'SOFT_DELETE',
        datos_anteriores: { codigo_interno: 'PROD-0017', estatus: 'ACTIVO' },
        datos_nuevos: { codigo_interno: 'PROD-0017', estatus: 'INACTIVO' }
      },
      {
        usuario_id: getEmpId('cajera2'),
        tabla_modificada: 'clientes',
        operacion: 'UPDATE',
        datos_anteriores: { rfc: 'COM2102108Z3', email: 'anterior@compacifico.mx' },
        datos_nuevos: { rfc: 'COM2102108Z3', email: 'contacto@compacifico.mx' }
      }
    ];

    for (const ev of eventosAuditoriaExtra) {
      await registrarBitacora(ev);
    }
    console.log(`  ✔ Eventos de auditoría registrados (UPDATE de precios, SOFT_DELETE de catálogo y UPDATE de clientes).`);

    console.log('\n================================================================');
    console.log('🎉 INSERCIÓN DE DATOS DE PRUEBA COMPLETADA CON ÉXITO');
    console.log('================================================================');
    console.log('Resumen de credenciales de prueba disponibles:');
    console.log('  • Administrador : usuario: admin       | pass: admin123');
    console.log('  • Cajero Matutino: usuario: cajero1     | pass: cajero123');
    console.log('  • Cajera Vespertina: usuario: cajera2   | pass: cajero123');
    console.log('  • Supervisor    : usuario: supervisor  | pass: super123');
    console.log('  • Inactivo      : usuario: inactivo    | pass: baja123');
    console.log('================================================================\n');

  } catch (error) {
    console.error('❌ Error fatal durante la inserción de datos semilla:', error);
  } finally {
    await pool.end();
  }
}

seed();
