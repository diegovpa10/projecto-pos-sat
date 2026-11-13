# Backend API REST - Sistema POS con Facturación Electrónica SAT (CFDI 4.0)

API REST construida con **Node.js**, **Express.js** y **MySQL**, diseñada para la gestión de punto de venta (tickets, ventas, catálogos) y emisión de Comprobantes Fiscales Digitales por Internet (CFDI versión 4.0) con generación de XML oficial, renderizado de PDF con código QR y despacho por correo electrónico.

---

## 📁 Estructura del Proyecto

```
C:\Dev2\SAT\
├── config/
│   └── db.js                 # Pool de conexiones MySQL2 con soporte para transacciones
├── controllers/
│   ├── auth.controller.js        # Login con JWT, roles y perfiles
│   ├── clientes.controller.js    # CRUD de Clientes con validación SAT de RFC
│   ├── proveedores.controller.js # CRUD de Proveedores
│   ├── categorias.controller.js  # CRUD de Categorías
│   ├── productos.controller.js   # CRUD de Productos/Servicios con claves SAT
│   ├── ventas.controller.js      # Registro de ventas/tickets y cálculo de IVA
│   ├── facturas.controller.js    # Flujo de emisión CFDI, cancelación y reenvío
│   ├── catalogos.controller.js   # Catálogos oficiales del SAT
│   └── bitacora.controller.js    # Consulta de logs de auditoría
├── database/
│   └── schema.sql            # Script DDL completo de base de datos y seeders SAT
├── middlewares/
│   ├── auth.middleware.js     # Verificación de JWT Bearer Token
│   ├── role.middleware.js     # Control de acceso basado en roles (ADMIN, CAJERO)
│   └── error.middleware.js    # Manejador centralizado de errores
├── routes/
│   ├── auth.routes.js         # /api/auth
│   ├── clientes.routes.js     # /api/clientes
│   ├── proveedores.routes.js  # /api/proveedores
│   ├── categorias.routes.js   # /api/categorias
│   ├── productos.routes.js    # /api/productos
│   ├── ventas.routes.js       # /api/ventas
│   ├── facturas.routes.js     # /api/facturas
│   ├── catalogos.routes.js    # /api/catalogos
│   └── bitacora.routes.js     # /api/bitacora
├── services/
│   ├── cfdiXmlService.js      # Constructor de XML CFDI 4.0 con Timbre y sellos
│   ├── pdfService.js          # Renderizado de factura PDF profesional con PDFKit y QR
│   └── emailService.js        # Envío SMTP de XML y PDF vía Nodemailer
├── utils/
│   ├── rfcValidator.js        # Validador de RFC (Física, Moral, Genéricos SAT)
│   ├── satValidator.js        # Validador de reglas y catálogos SAT
│   └── auditLogger.js         # Registro automático en la tabla bitacora
├── storage/                   # Almacén de archivos generados (XML y PDF)
├── .env                       # Variables de entorno
├── server.js                  # Punto de entrada de la aplicación
└── package.json               # Dependencias y scripts
```

---

## 🚀 Puesta en Marcha

### 1. Requisitos
- **Node.js** v18+ (actualmente probado en v24)
- **MySQL** 8.0 o MariaDB

### 2. Configurar la Base de Datos
Importa el script SQL en tu gestor MySQL (Workbench, DBeaver, phpMyAdmin o terminal):
```bash
mysql -u root -p < database/schema.sql
```

### 3. Configurar `.env`
Edita el archivo `.env` según tus credenciales locales:
```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=pos_sat_db
JWT_SECRET=tu_secreto_seguro_jwt
```

### 4. Ejecutar el Servidor
```bash
# Modo producción
npm start

# Modo desarrollo con auto-recarga
npm run dev
```

> **Nota:** Al iniciar por primera vez con la base de datos conectada, se crea automáticamente el usuario administrador inicial:
> - **Usuario:** `admin`
> - **Contraseña:** `admin123`

---

## 📡 Catálogo de Endpoints REST

### 🔐 1. Autenticación (`/api/auth`)
| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Inicia sesión y retorna JWT Bearer Token | Público |
| `GET` | `/api/auth/perfil` | Obtiene los datos del empleado autenticado | Privado |
| `POST` | `/api/auth/usuarios` | Registra un nuevo empleado (cajero/admin) | ADMIN |

---

### 👥 2. Clientes (`/api/clientes`)
Valida estrictamente estructura de RFC y catálogos SAT (Régimen y Uso CFDI).
| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/clientes` | Lista clientes activos (soporta `?busqueda=`) |
| `GET` | `/api/clientes/:id` | Detalle de un cliente |
| `POST` | `/api/clientes` | Crear cliente (valida RFC Física/Moral/Genérico) |
| `PUT` | `/api/clientes/:id` | Actualizar cliente |
| `DELETE`| `/api/clientes/:id` | Borrado lógico (`estatus = 'BAJA'`) |

---

### 📦 3. Productos y Servicios (`/api/productos`)
| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/productos` | Lista catálogo con categoría, proveedor y claves SAT |
| `GET` | `/api/productos/:id` | Detalle del producto |
| `POST` | `/api/productos` | Crear producto (valida clave SAT, unidad, objeto imp) |
| `PUT` | `/api/productos/:id` | Actualizar producto |
| `DELETE`| `/api/productos/:id` | Borrado lógico (`estatus = 'BAJA'`) |

---

### 🛒 4. Ventas y Punto de Venta (`/api/ventas`)
| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/ventas` | Lista de ventas/tickets (filtros por fecha, cliente, estatus) |
| `GET` | `/api/ventas/:id` | Detalle con desglose de productos y estatus de factura |
| `POST` | `/api/ventas` | Registra una venta, calcula subtotal e IVA, y opcionalmente timbra |

**Ejemplo de Payload para Crear Venta:**
```json
{
  "cliente_id": 1,
  "forma_pago_codigo": "01",
  "metodo_pago_codigo": "PUE",
  "generar_factura": true,
  "items": [
    {
      "producto_id": 1,
      "cantidad": 2,
      "valor_unitario": 150.00
    }
  ]
}
```

---

### 📑 5. Facturación Fiscal SAT CFDI 4.0 (`/api/facturas`)
Flujo automatizado:
$$\text{Venta} \longrightarrow \text{Validación SAT} \longrightarrow \text{Construcción XML} \longrightarrow \text{Renderizado PDF} \longrightarrow \text{Envío por Correo}$$

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `POST` | `/api/facturas/emitir/:venta_id` | Genera CFDI 4.0, XML, PDF y envía email |
| `GET` | `/api/facturas` | Lista de facturas emitidas con estatus |
| `GET` | `/api/facturas/:id` | Consulta datos de timbre fiscal y sellos |
| `GET` | `/api/facturas/:id/xml` | Descarga directa del archivo XML timbrado |
| `GET` | `/api/facturas/:id/pdf` | Descarga de la representación impresa PDF |
| `POST` | `/api/facturas/:id/reenviar-correo` | Reenvía XML y PDF por correo al cliente |
| `POST` | `/api/facturas/:id/cancelar` | Cancela la factura ante el SAT con motivo (`01`-`04`) |

---

### 📚 6. Catálogos SAT (`/api/catalogos`)
Endpoints públicos para poblar selectores en el cliente:
- `GET /api/catalogos/regimenes-fiscales`
- `GET /api/catalogos/usos-cfdi`
- `GET /api/catalogos/formas-pago`
- `GET /api/catalogos/metodos-pago`
- `GET /api/catalogos/unidades-medida`
- `GET /api/catalogos/claves-prodserv?busqueda=computadora`
- `GET /api/catalogos/objetos-impuesto`
- `GET /api/catalogos/motivos-cancelacion`

---

### 🛡️ 7. Bitácora de Auditoría (`/api/bitacora`)
- `GET /api/bitacora?tabla=facturas_cfdi&operacion=INSERT`
Registra automáticamente qué usuario ejecutó la operación, en qué fecha/hora y qué datos cambiaron (en formato JSON estructurado).
