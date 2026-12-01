# Sistema POS con Facturación Electrónica SAT (CFDI 4.0)

Sistema integral de **Punto de Venta (POS)** y **Facturación Electrónica Mexicana (CFDI 4.0)** con arquitectura desacoplada:
- **Frontend (Cliente):** React.js + Vite + Lucide Icons (Punto de venta, panel de facturación, catálogos, corte de caja y auditoría).
- **Backend (Servidor):** Node.js con Express.js (API REST con arquitectura MVC, validaciones fiscales y despacho de comprobantes).
- **Base de Datos:** MySQL (almacenamiento relacional de catálogos SAT, operaciones, clientes, productos y bitácora).

---

## 📁 Estructura del Proyecto

```
C:\Dev2\SAT\
├── frontend/                 # Aplicación Cliente en React.js (Vite)
│   ├── src/
│   │   ├── api/client.js     # Cliente API con gestión automática de JWT
│   │   ├── context/          # AuthContext (Sesiones y roles)
│   │   ├── views/            # Vistas: POS, Facturación, Clientes, Productos,
│   │   │                     # Proveedores, Categorías, Corte de Caja, Bitácora y Config
│   │   ├── App.jsx           # Sidebar de navegación y control de vistas
│   │   └── index.css         # Estilos visuales modernos
│   └── package.json
├── config/
│   └── db.js                 # Pool de conexiones MySQL2 con soporte para transacciones
├── controllers/              # Controladores de lógica de negocio
├── database/
│   └── schema.sql            # Script DDL completo de base de datos y seeders SAT
├── middlewares/              # JWT, control de roles y manejo centralizado de errores
├── routes/                   # Rutas REST organizadas por prefijo
├── services/
│   ├── cfdiXmlService.js      # Constructor de XML CFDI 4.0 con Timbre y sellos
│   ├── pdfService.js          # Renderizado de factura PDF con PDFKit y código QR SAT
│   └── emailService.js        # Envío SMTP de XML y PDF vía Nodemailer
├── utils/
│   ├── rfcValidator.js        # Validador estricto de RFC (Física, Moral, Genéricos SAT)
│   ├── satValidator.js        # Validador de reglas y catálogos SAT en BD
│   └── auditLogger.js         # Registro automático en la tabla bitacora
├── storage/                   # Almacén de archivos generados (XML y PDF)
├── server.js                  # Servidor Express y despacho de API / Frontend
└── package.json               # Dependencias raíz y scripts de ejecución
```

---

## 🚀 Puesta en Marcha Rápida

### 1. Iniciar la Base de Datos en MySQL (XAMPP o servicio local)
Asegúrate de que MySQL esté activo en XAMPP e importa la base de datos:
```powershell
Get-Content database\schema.sql | & "C:\Users\diego\OneDrive\Documentos\XAMPP\mysql\bin\mysql.exe" -u root
```

### 2. Iniciar el Servidor Backend
En la raíz del proyecto (`C:\Dev2\SAT`):
```bash
npm run dev
```
*El servidor arrancará en: `http://localhost:3000` y creará automáticamente el usuario administrador inicial:*
- **Usuario:** `admin`
- **Contraseña:** `admin123`

### 3. Iniciar el Frontend (React.js)
En una segunda terminal (o accede directamente a `http://localhost:3000`):
```bash
# Para desarrollo con recarga en vivo de React:
npm run client
```
*El frontend estará disponible en:* `http://localhost:5173`

---

## 🖥️ Módulos de la Aplicación en React

1. **Punto de Venta (Caja / POS):**
   - Catálogo interactivo de productos con búsqueda en tiempo real y filtro por categoría.
   - Carrito de compras con cálculo exacto de subtotal, IVA (16%) y total neto.
   - Selector de cliente receptor (con datos fiscales automáticos).
   - Selector de Forma y Método de Pago SAT.
   - Opción para timbrar de inmediato la Factura CFDI 4.0 al cobrar.
   - Modal de cierre con descarga instantánea de XML y PDF.

2. **Panel de Facturación CFDI 4.0:**
   - Lista completa de facturas emitidas con estatus (`TIMBRADA` / `CANCELADA`).
   - Descarga directa de archivos XML oficiales y representación impresa PDF con código QR.
   - Reenvío de comprobantes por correo electrónico al cliente.
   - Cancelación de facturas ante el SAT especificando el motivo oficial (`01` al `04`) y UUID de sustitución.

3. **Corte de Caja Diario:**
   - Resumen del día con total recaudado, tickets emitidos, desglose de impuestos y comparativa de facturadas vs no facturadas.
   - Desglose de ingresos por forma de pago (efectivo, tarjeta, transferencia).

4. **Gestión de Entidades (CRUDs con Borrado Lógico):**
   - **Clientes:** Validación rigurosa de RFC (Persona Física 13 car., Moral 12 car., Genéricos `XAXX010101000` / `XEXX010101000`), Código Postal y catálogos SAT.
   - **Productos y Servicios:** Asignación de Clave SAT (`c_ClaveProdServ`), Unidad SAT, precios de compra y venta, e IVA.
   - **Proveedores:** Directorio de proveedores que surten mercancía al negocio.
   - **Categorías:** Agrupación interna de productos.

5. **Bitácora de Auditoría:**
   - Registro cronológico inmutable de todas las operaciones (`INSERT`, `UPDATE`, `SOFT_DELETE`, `CANCEL`, `LOGIN`).
   - Modal para inspeccionar los datos anteriores y nuevos en formato JSON.

6. **Configuración del Emisor:**
   - Formulario para actualizar el RFC, Razón Social, Código Postal de expedición y Régimen Fiscal de la empresa emisora.
