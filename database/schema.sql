-- Active: 1794331670034@@127.0.0.1@5432
-- ==============================================================================
-- BASE DE DATOS: pos_sat_db (MySQL 8.0+)
-- Arquitectura para API REST (Node.js + Express) con Facturación CFDI 4.0 (SAT)
-- Basado en el Modelo Entidad-Relación (diagrama_er_sistema_pos_sat)
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS `pos_sat_db`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE `pos_sat_db`;

-- Asegurar codificación UTF-8 para caracteres en español (acentos, ñ, etc.)
SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

-- Desactivar temporalmente verificación de claves foráneas para recreación limpia
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `bitacora`;
DROP TABLE IF EXISTS `facturas_cfdi`;
DROP TABLE IF EXISTS `ventas_detalle`;
DROP TABLE IF EXISTS `ventas`;
DROP TABLE IF EXISTS `productos_servicios`;
DROP TABLE IF EXISTS `clientes`;
DROP TABLE IF EXISTS `usuarios_empleados`;
DROP TABLE IF EXISTS `categorias`;
DROP TABLE IF EXISTS `proveedores`;
DROP TABLE IF EXISTS `configuracion_emisor_csd`;
DROP TABLE IF EXISTS `regimen_uso_cfdi`;
DROP TABLE IF EXISTS `motivos_cancelacion`;
DROP TABLE IF EXISTS `objetos_impuesto`;
DROP TABLE IF EXISTS `claves_productos_sat`;
DROP TABLE IF EXISTS `unidades_medida`;
DROP TABLE IF EXISTS `metodos_pago`;
DROP TABLE IF EXISTS `formas_pago`;
DROP TABLE IF EXISTS `usos_cfdi`;
DROP TABLE IF EXISTS `regimenes_fiscales`;

SET FOREIGN_KEY_CHECKS = 1;

-- ==============================================================================
-- 1. CATÁLOGOS SAT (ANEXO 20 - CFDI 4.0)
-- ==============================================================================

-- Catálogo: c_RegimenFiscal
CREATE TABLE `regimenes_fiscales` (
  `codigo` VARCHAR(3) NOT NULL,
  `descripcion` VARCHAR(150) NOT NULL,
  PRIMARY KEY (`codigo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo: c_UsoCFDI
CREATE TABLE `usos_cfdi` (
  `codigo` VARCHAR(4) NOT NULL,
  `descripcion` VARCHAR(150) NOT NULL,
  PRIMARY KEY (`codigo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Matriz de compatibilidad: Régimen Fiscal vs Uso de CFDI (Regla SAT 4.0)
CREATE TABLE `regimen_uso_cfdi` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `regimen_codigo` VARCHAR(3) NOT NULL,
  `uso_cfdi_codigo` VARCHAR(4) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_regimen_uso` (`regimen_codigo`, `uso_cfdi_codigo`),
  CONSTRAINT `fk_ruc_regimen` FOREIGN KEY (`regimen_codigo`)
    REFERENCES `regimenes_fiscales` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_ruc_uso` FOREIGN KEY (`uso_cfdi_codigo`)
    REFERENCES `usos_cfdi` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo: c_FormaPago
CREATE TABLE `formas_pago` (
  `codigo` VARCHAR(2) NOT NULL,
  `descripcion` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`codigo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo: c_MetodoPago
CREATE TABLE `metodos_pago` (
  `codigo` VARCHAR(3) NOT NULL,
  `descripcion` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`codigo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo: c_ClaveUnidad
CREATE TABLE `unidades_medida` (
  `codigo_sat` VARCHAR(5) NOT NULL,
  `nombre` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`codigo_sat`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo: c_ClaveProdServ
CREATE TABLE `claves_productos_sat` (
  `codigo_sat` VARCHAR(10) NOT NULL,
  `descripcion` VARCHAR(200) NOT NULL,
  PRIMARY KEY (`codigo_sat`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo: c_ObjetoImp
CREATE TABLE `objetos_impuesto` (
  `codigo` VARCHAR(2) NOT NULL,
  `descripcion` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`codigo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo: c_MotivoCancelacion
CREATE TABLE `motivos_cancelacion` (
  `codigo` VARCHAR(2) NOT NULL,
  `descripcion` VARCHAR(150) NOT NULL,
  PRIMARY KEY (`codigo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 2. CONFIGURACIÓN Y TABLAS MAESTRAS DEL SISTEMA
-- ==============================================================================

-- Configuración del Emisor y Certificado de Sello Digital (CSD)
CREATE TABLE `configuracion_emisor_csd` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `rfc_emisor` VARCHAR(13) NOT NULL,
  `razon_social` VARCHAR(200) NOT NULL,
  `codigo_postal` VARCHAR(5) NOT NULL,
  `regimen_fiscal_codigo` VARCHAR(3) NOT NULL,
  `ruta_cer` VARCHAR(255) DEFAULT NULL,
  `ruta_key` VARCHAR(255) DEFAULT NULL,
  `pass_key_cifrada` VARCHAR(255) DEFAULT NULL,
  `pac_api_token` VARCHAR(255) DEFAULT NULL,
  `pac_url_endpoint` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_emisor_regimen` FOREIGN KEY (`regimen_fiscal_codigo`)
    REFERENCES `regimenes_fiscales` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Proveedores habituales de mercancía
CREATE TABLE `proveedores` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `rfc` VARCHAR(13) DEFAULT NULL,
  `nombre_comercial` VARCHAR(150) NOT NULL,
  `contacto` VARCHAR(100) DEFAULT NULL,
  `telefono` VARCHAR(20) DEFAULT NULL,
  `email` VARCHAR(150) DEFAULT NULL,
  `estatus` VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
  PRIMARY KEY (`id`),
  INDEX `idx_proveedor_nombre` (`nombre_comercial`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Categorías de Productos
CREATE TABLE `categorias` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `nombre` VARCHAR(100) NOT NULL,
  `descripcion` VARCHAR(255) DEFAULT NULL,
  `estatus` VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Usuarios / Empleados (Cajeros, Administradores)
CREATE TABLE `usuarios_empleados` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `nombre` VARCHAR(100) NOT NULL,
  `usuario` VARCHAR(50) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `rol` VARCHAR(30) NOT NULL DEFAULT 'CAJERO',
  `estatus` VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_usuario` (`usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Clientes receptores de facturas
CREATE TABLE `clientes` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `rfc` VARCHAR(13) NOT NULL,
  `razon_social` VARCHAR(200) NOT NULL,
  `codigo_postal` VARCHAR(5) NOT NULL,
  `regimen_fiscal_codigo` VARCHAR(3) NOT NULL,
  `uso_cfdi_codigo` VARCHAR(4) NOT NULL,
  `num_registro_tributario` VARCHAR(40) DEFAULT NULL,
  `email` VARCHAR(150) DEFAULT NULL,
  `estatus` VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
  PRIMARY KEY (`id`),
  INDEX `idx_cliente_rfc` (`rfc`),
  CONSTRAINT `fk_cliente_regimen` FOREIGN KEY (`regimen_fiscal_codigo`)
    REFERENCES `regimenes_fiscales` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_cliente_uso` FOREIGN KEY (`uso_cfdi_codigo`)
    REFERENCES `usos_cfdi` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo de Productos y Servicios
CREATE TABLE `productos_servicios` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `categoria_id` INT NOT NULL,
  `proveedor_id` INT NOT NULL,
  `clave_sat` VARCHAR(10) NOT NULL,
  `unidad_sat` VARCHAR(5) NOT NULL,
  `objeto_imp_codigo` VARCHAR(2) NOT NULL,
  `codigo_interno` VARCHAR(50) NOT NULL,
  `descripcion` VARCHAR(255) NOT NULL,
  `precio_compra` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `precio_venta` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `tasa_iva` DECIMAL(4,2) NOT NULL DEFAULT 0.16,
  `estatus` VARCHAR(20) NOT NULL DEFAULT 'ACTIVO',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_codigo_interno` (`codigo_interno`),
  INDEX `idx_prod_descripcion` (`descripcion`),
  CONSTRAINT `fk_prod_categoria` FOREIGN KEY (`categoria_id`)
    REFERENCES `categorias` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_prod_proveedor` FOREIGN KEY (`proveedor_id`)
    REFERENCES `proveedores` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_prod_clavesat` FOREIGN KEY (`clave_sat`)
    REFERENCES `claves_productos_sat` (`codigo_sat`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_prod_unidadsat` FOREIGN KEY (`unidad_sat`)
    REFERENCES `unidades_medida` (`codigo_sat`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_prod_objetoimp` FOREIGN KEY (`objeto_imp_codigo`)
    REFERENCES `objetos_impuesto` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 3. TRANSACCIONALES: VENTAS, DETALLE Y FACTURACIÓN CFDI
-- ==============================================================================

-- Cabecera de Ventas / Tickets
CREATE TABLE `ventas` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `empleado_id` INT NOT NULL,
  `cliente_id` INT NOT NULL,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `forma_pago_codigo` VARCHAR(2) NOT NULL,
  `metodo_pago_codigo` VARCHAR(3) NOT NULL,
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `iva` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `estatus_facturacion` VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE',
  PRIMARY KEY (`id`),
  INDEX `idx_venta_fecha` (`fecha`),
  INDEX `idx_venta_estatus` (`estatus_facturacion`),
  CONSTRAINT `fk_venta_empleado` FOREIGN KEY (`empleado_id`)
    REFERENCES `usuarios_empleados` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_venta_cliente` FOREIGN KEY (`cliente_id`)
    REFERENCES `clientes` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_venta_formapago` FOREIGN KEY (`forma_pago_codigo`)
    REFERENCES `formas_pago` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_venta_metodopago` FOREIGN KEY (`metodo_pago_codigo`)
    REFERENCES `metodos_pago` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Detalle de Líneas de Venta
CREATE TABLE `ventas_detalle` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `venta_id` INT NOT NULL,
  `producto_id` INT NOT NULL,
  `cantidad` DECIMAL(10,2) NOT NULL,
  `valor_unitario` DECIMAL(10,2) NOT NULL,
  `importe` DECIMAL(12,2) NOT NULL,
  `iva_trasladado` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  INDEX `idx_vd_venta` (`venta_id`),
  CONSTRAINT `fk_vd_venta` FOREIGN KEY (`venta_id`)
    REFERENCES `ventas` (`id`) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_vd_producto` FOREIGN KEY (`producto_id`)
    REFERENCES `productos_servicios` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Facturas CFDI 4.0 Timbradas ante el SAT (Relación 1 a 1 con Ventas)
CREATE TABLE `facturas_cfdi` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `venta_id` INT NOT NULL,
  `tipo_cfdi` VARCHAR(20) NOT NULL DEFAULT 'I',
  `periodicidad_global` VARCHAR(20) DEFAULT NULL,
  `meses_global` VARCHAR(2) DEFAULT NULL,
  `anio_global` INT DEFAULT NULL,
  `uuid` VARCHAR(36) DEFAULT NULL,
  `folio` INT DEFAULT NULL,
  `serie` VARCHAR(10) DEFAULT NULL,
  `fecha_expedicion` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `lugar_expedicion_cp` VARCHAR(5) NOT NULL,
  `sello_digital_emisor` TEXT DEFAULT NULL,
  `sello_sat` TEXT DEFAULT NULL,
  `certificado_numero` VARCHAR(30) DEFAULT NULL,
  `estatus` VARCHAR(20) NOT NULL DEFAULT 'TIMBRADA',
  `motivo_cancelacion_codigo` VARCHAR(2) DEFAULT NULL,
  `uuid_sustitucion` VARCHAR(36) DEFAULT NULL,
  `ruta_xml` VARCHAR(255) DEFAULT NULL,
  `ruta_pdf` VARCHAR(255) DEFAULT NULL,
  `qr_cadena` TEXT DEFAULT NULL,
  `correo_enviado` BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_factura_venta` (`venta_id`),
  UNIQUE KEY `uk_factura_uuid` (`uuid`),
  INDEX `idx_factura_folio` (`serie`, `folio`),
  CONSTRAINT `fk_cfdi_venta` FOREIGN KEY (`venta_id`)
    REFERENCES `ventas` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_cfdi_motivocanc` FOREIGN KEY (`motivo_cancelacion_codigo`)
    REFERENCES `motivos_cancelacion` (`codigo`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 4. SEGURIDAD Y AUDITORÍA
-- ==============================================================================

-- Bitácora de cambios para operaciones críticas
CREATE TABLE `bitacora` (
  `id` INT AUTO_INCREMENT NOT NULL,
  `usuario_id` INT DEFAULT NULL,
  `tabla_modificada` VARCHAR(50) NOT NULL,
  `operacion` VARCHAR(20) NOT NULL,
  `fecha_hora` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `datos_anteriores` TEXT DEFAULT NULL,
  `datos_nuevos` TEXT DEFAULT NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_bitacora_fecha` (`fecha_hora`),
  CONSTRAINT `fk_bitacora_usuario` FOREIGN KEY (`usuario_id`)
    REFERENCES `usuarios_empleados` (`id`) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 5. DATOS SEMILLA BÁSICOS (CATÁLOGOS SAT INDISPENSABLES PARA CFDI 4.0)
-- ==============================================================================

-- Regímenes Fiscales más comunes
INSERT INTO `regimenes_fiscales` (`codigo`, `descripcion`) VALUES
('601', 'General de Ley Personas Morales'),
('603', 'Personas Morales con Fines no Lucrativos'),
('605', 'Sueldos y Salarios e Ingresos Asimilados a Salarios'),
('606', 'Arrendamiento'),
('612', 'Personas Físicas con Actividades Empresariales y Profesionales'),
('616', 'Sin obligaciones fiscales'),
('621', 'Incorporación Fiscal'),
('625', 'Régimen de las Actividades Empresariales con ingresos a través de Plataformas Tecnológicas'),
('626', 'Régimen Simplificado de Confianza (RESICO)');

-- Usos de CFDI principales
INSERT INTO `usos_cfdi` (`codigo`, `descripcion`) VALUES
('G01', 'Adquisición de mercancías'),
('G02', 'Devoluciones, descuentos o bonificaciones'),
('G03', 'Gastos en general'),
('I01', 'Construcciones'),
('I04', 'Equipo de computo y accesorios'),
('P01', 'Por definir (No válido en CFDI 4.0 salvo casos especiales)'),
('S01', 'Sin efectos fiscales'),
('CP01', 'Pagos'),
('CN01', 'Nómina');

-- Compatibilidad común Régimen vs Uso
INSERT INTO `regimen_uso_cfdi` (`regimen_codigo`, `uso_cfdi_codigo`) VALUES
('601', 'G01'), ('601', 'G03'), ('601', 'S01'),
('612', 'G01'), ('612', 'G03'), ('612', 'S01'),
('626', 'G01'), ('626', 'G03'), ('626', 'S01'),
('616', 'S01');

-- Formas de Pago SAT
INSERT INTO `formas_pago` (`codigo`, `descripcion`) VALUES
('01', 'Efectivo'),
('02', 'Cheque nominativo'),
('03', 'Transferencia electrónica de fondos'),
('04', 'Tarjeta de crédito'),
('28', 'Tarjeta de débito'),
('99', 'Por definir');

-- Métodos de Pago SAT
INSERT INTO `metodos_pago` (`codigo`, `descripcion`) VALUES
('PUE', 'Pago en una sola exhibición'),
('PPD', 'Pago en parcialidades o diferido');

-- Objetos de Impuesto SAT (CFDI 4.0)
INSERT INTO `objetos_impuesto` (`codigo`, `descripcion`) VALUES
('01', 'No objeto de impuesto'),
('02', 'Sí objeto de impuesto'),
('03', 'Sí objeto del impuesto y no obligado al desglose'),
('04', 'Sí objeto del impuesto y no causa impuesto');

-- Motivos de Cancelación SAT
INSERT INTO `motivos_cancelacion` (`codigo`, `descripcion`) VALUES
('01', 'Comprobante emitido con errores con relación'),
('02', 'Comprobante emitido con errores sin relación'),
('03', 'No se llevó a cabo la operación'),
('04', 'Operación nominativa relacionada en una factura global');

-- Unidades de Medida SAT comunes
INSERT INTO `unidades_medida` (`codigo_sat`, `nombre`) VALUES
('H87', 'Pieza'),
('KGM', 'Kilogramo'),
('LTR', 'Litro'),
('E48', 'Unidad de servicio'),
('ACT', 'Actividad'),
('XBX', 'Caja');

-- Claves de Producto/Servicio SAT comunes
INSERT INTO `claves_productos_sat` (`codigo_sat`, `descripcion`) VALUES
('01010101', 'No existe en el catálogo'),
('50192100', 'Dulces y golosinas'),
('50202300', 'Bebidas no alcohólicas'),
('43211500', 'Computadores'),
('80141600', 'Actividades de ventas y comercialización');
