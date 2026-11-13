import os
import shutil
import sys
from graphviz import Digraph

# Configuración automática del PATH de Graphviz en Windows si no está presente
def configurar_path_graphviz():
    if shutil.which("dot") is not None:
        return True

    posibles_rutas = [
        r"C:\Program Files\Graphviz\bin",
        r"C:\Program Files (x86)\Graphviz\bin",
        r"C:\Graphviz\bin",
        os.path.expandvars(r"%LOCALAPPDATA%\Programs\Graphviz\bin"),
        os.path.expandvars(r"%ProgramFiles%\Graphviz\bin"),
        os.path.expandvars(r"%ProgramFiles(x86)%\Graphviz\bin"),
        r"C:\ProgramData\chocolatey\lib\graphviz\tools\Graphviz\bin",
        r"C:\tools\graphviz\bin",
    ]

    for ruta in posibles_rutas:
        if os.path.isdir(ruta) and os.path.isfile(os.path.join(ruta, "dot.exe")):
            os.environ["PATH"] = ruta + os.pathsep + os.environ.get("PATH", "")
            return True

    return False

if not configurar_path_graphviz():
    print(
        "ERROR: No se encontró el ejecutable 'dot' de Graphviz.\n"
        "Asegúrate de tener instalado Graphviz y que su carpeta 'bin' esté en el PATH del sistema.\n"
        "Puedes descargarlo desde: https://graphviz.org/download/",
        file=sys.stderr
    )
    sys.exit(1)

# Directorio de salida (raíz del proyecto SAT)
directorio_script = os.path.dirname(os.path.abspath(__file__))
directorio_proyecto = os.path.abspath(os.path.join(directorio_script, ".."))
archivo_salida = os.path.join(directorio_proyecto, 'diagrama_er_sistema_pos_sat')

# Configuración del grafo
dot = Digraph(
    'ERD_SAT_POS',
    filename=archivo_salida,
    format='png'
)

# Parámetros visuales tipo IDEF1X / Chen / Crow's Foot
dot.attr(rankdir='LR', splines='ortho', nodesep='0.8', ranksep='1.0')
dot.attr('node', shape='none', fontname='Helvetica', fontsize='10')
dot.attr('edge', fontname='Helvetica', fontsize='9', color='#333333')

def crear_tabla(nombre, pk_campos, otros_campos):
    """
    Genera una tabla HTML al estilo IDEF1X con cabecera gris,
    columna de rol (PK/FK), nombre de atributo subrayado/normal y tipo de dato.
    """
    html = ['<<TABLE BORDER="0" CELLBORDER="1" CELLSPACING="0" CELLPADDING="4">']
    # Cabecera
    html.append(f'<TR><TD COLSPAN="3" BGCOLOR="#D3D3D3"><B>{nombre}</B></TD></TR>')
    
    # Claves Primarias (PK)
    for pk, tipo in pk_campos:
        html.append(f'<TR><TD ALIGN="CENTER" BGCOLOR="#F2F2F2"><B>PK</B></TD><TD ALIGN="LEFT"><U>{pk}</U></TD><TD ALIGN="LEFT" COLOR="#555555">{tipo}</TD></TR>')
    
    # Claves Foráneas y Atributos Normales
    for rol, campo, tipo in otros_campos:
        rol_txt = f'<B>{rol}</B>' if rol else ''
        html.append(f'<TR><TD ALIGN="CENTER">{rol_txt}</TD><TD ALIGN="LEFT">{campo}</TD><TD ALIGN="LEFT" COLOR="#555555">{tipo}</TD></TR>')
        
    html.append('</TABLE>>')
    return ''.join(html)

# ==================== DEFINICIÓN DE ENTIDADES ====================

# 1. Catálogos SAT
dot.node('REGIMENES_FISCALES', crear_tabla(
    'regimenes_fiscales',
    [('codigo', 'varchar(3)')],
    [('', 'descripcion', 'varchar(150)')]
))

dot.node('USOS_CFDI', crear_tabla(
    'usos_cfdi',
    [('codigo', 'varchar(4)')],
    [('', 'descripcion', 'varchar(150)')]
))

dot.node('REGIMEN_USO_CFDI', crear_tabla(
    'regimen_uso_cfdi',
    [('id', 'int')],
    [('FK', 'regimen_codigo', 'varchar(3)'),
     ('FK', 'uso_cfdi_codigo', 'varchar(4)')]
))

dot.node('FORMAS_PAGO', crear_tabla(
    'formas_pago',
    [('codigo', 'varchar(2)')],
    [('', 'descripcion', 'varchar(100)')]
))

dot.node('METODOS_PAGO', crear_tabla(
    'metodos_pago',
    [('codigo', 'varchar(3)')],
    [('', 'descripcion', 'varchar(100)')]
))

dot.node('UNIDADES_MEDIDA', crear_tabla(
    'unidades_medida',
    [('codigo_sat', 'varchar(5)')],
    [('', 'nombre', 'varchar(100)')]
))

dot.node('CLAVES_PRODUCTOS_SAT', crear_tabla(
    'claves_productos_sat',
    [('codigo_sat', 'varchar(10)')],
    [('', 'descripcion', 'varchar(200)')]
))

dot.node('OBJETOS_IMPUESTO', crear_tabla(
    'objetos_impuesto',
    [('codigo', 'varchar(2)')],
    [('', 'descripcion', 'varchar(100)')]
))

dot.node('MOTIVOS_CANCELACION', crear_tabla(
    'motivos_cancelacion',
    [('codigo', 'varchar(2)')],
    [('', 'descripcion', 'varchar(150)')]
))

# 2. Configuración y Maestros
dot.node('CONFIGURACION_EMISOR_CSD', crear_tabla(
    'configuracion_emisor_csd',
    [('id', 'int')],
    [('', 'rfc_emisor', 'varchar(13)'),
     ('', 'razon_social', 'varchar(200)'),
     ('', 'codigo_postal', 'varchar(5)'),
     ('FK', 'regimen_fiscal_codigo', 'varchar(3)'),
     ('', 'ruta_cer', 'varchar(255)'),
     ('', 'ruta_key', 'varchar(255)'),
     ('', 'pass_key_cifrada', 'varchar(255)'),
     ('', 'pac_api_token', 'varchar(255)'),
     ('', 'pac_url_endpoint', 'varchar(255)')]
))

dot.node('PROVEEDORES', crear_tabla(
    'proveedores',
    [('id', 'int')],
    [('', 'rfc', 'varchar(13)'),
     ('', 'nombre_comercial', 'varchar(150)'),
     ('', 'contacto', 'varchar(100)'),
     ('', 'telefono', 'varchar(20)'),
     ('', 'email', 'varchar(150)'),
     ('', 'estatus', 'varchar(20)')]
))

dot.node('CATEGORIAS', crear_tabla(
    'categorias',
    [('id', 'int')],
    [('', 'nombre', 'varchar(100)'),
     ('', 'descripcion', 'varchar(255)'),
     ('', 'estatus', 'varchar(20)')]
))

dot.node('USUARIOS_EMPLEADOS', crear_tabla(
    'usuarios_empleados',
    [('id', 'int')],
    [('', 'nombre', 'varchar(100)'),
     ('', 'usuario', 'varchar(50)'),
     ('', 'password_hash', 'varchar(255)'),
     ('', 'rol', 'varchar(30)'),
     ('', 'estatus', 'varchar(20)')]
))

dot.node('CLIENTES', crear_tabla(
    'clientes',
    [('id', 'int')],
    [('', 'rfc', 'varchar(13)'),
     ('', 'razon_social', 'varchar(200)'),
     ('', 'codigo_postal', 'varchar(5)'),
     ('FK', 'regimen_fiscal_codigo', 'varchar(3)'),
     ('FK', 'uso_cfdi_codigo', 'varchar(4)'),
     ('', 'num_registro_tributario', 'varchar(40)'),
     ('', 'email', 'varchar(150)'),
     ('', 'estatus', 'varchar(20)')]
))

dot.node('PRODUCTOS_SERVICIOS', crear_tabla(
    'productos_servicios',
    [('id', 'int')],
    [('FK1', 'categoria_id', 'int'),
     ('FK2', 'proveedor_id', 'int'),
     ('FK3', 'clave_sat', 'varchar(10)'),
     ('FK4', 'unidad_sat', 'varchar(5)'),
     ('FK5', 'objeto_imp_codigo', 'varchar(2)'),
     ('', 'codigo_interno', 'varchar(50)'),
     ('', 'descripcion', 'varchar(255)'),
     ('', 'precio_compra', 'decimal(10,2)'),
     ('', 'precio_venta', 'decimal(10,2)'),
     ('', 'tasa_iva', 'decimal(4,2)'),
     ('', 'estatus', 'varchar(20)')]
))

# 3. Transaccionales y Auditoría
dot.node('VENTAS', crear_tabla(
    'ventas',
    [('id', 'int')],
    [('FK1', 'empleado_id', 'int'),
     ('FK2', 'cliente_id', 'int'),
     ('', 'fecha', 'datetime'),
     ('FK3', 'forma_pago_codigo', 'varchar(2)'),
     ('FK4', 'metodo_pago_codigo', 'varchar(3)'),
     ('', 'subtotal', 'decimal(12,2)'),
     ('', 'iva', 'decimal(12,2)'),
     ('', 'total', 'decimal(12,2)'),
     ('', 'estatus_facturacion', 'varchar(30)')]
))

dot.node('VENTAS_DETALLE', crear_tabla(
    'ventas_detalle',
    [('id', 'int')],
    [('FK1', 'venta_id', 'int'),
     ('FK2', 'producto_id', 'int'),
     ('', 'cantidad', 'decimal(10,2)'),
     ('', 'valor_unitario', 'decimal(10,2)'),
     ('', 'importe', 'decimal(12,2)'),
     ('', 'iva_trasladado', 'decimal(12,2)')]
))

dot.node('FACTURAS_CFDI', crear_tabla(
    'facturas_cfdi',
    [('id', 'int')],
    [('FK1', 'venta_id', 'int'),
     ('', 'tipo_cfdi', 'varchar(20)'),
     ('', 'periodicidad_global', 'varchar(20)'),
     ('', 'meses_global', 'varchar(2)'),
     ('', 'anio_global', 'int'),
     ('', 'uuid', 'varchar(36)'),
     ('', 'folio', 'int'),
     ('', 'serie', 'varchar(10)'),
     ('', 'fecha_expedicion', 'datetime'),
     ('', 'lugar_expedicion_cp', 'varchar(5)'),
     ('', 'sello_digital_emisor', 'text'),
     ('', 'sello_sat', 'text'),
     ('', 'certificado_numero', 'varchar(30)'),
     ('', 'estatus', 'varchar(20)'),
     ('FK2', 'motivo_cancelacion_codigo', 'varchar(2)'),
     ('', 'uuid_sustitucion', 'varchar(36)'),
     ('', 'ruta_xml', 'varchar(255)'),
     ('', 'ruta_pdf', 'varchar(255)'),
     ('', 'qr_cadena', 'text'),
     ('', 'correo_enviado', 'boolean')]
))

dot.node('BITACORA', crear_tabla(
    'bitacora',
    [('id', 'int')],
    [('FK', 'usuario_id', 'int'),
     ('', 'tabla_modificada', 'varchar(50)'),
     ('', 'operacion', 'varchar(20)'),
     ('', 'fecha_hora', 'datetime'),
     ('', 'datos_anteriores', 'text'),
     ('', 'datos_nuevos', 'text')]
))

# ==================== RELACIONES Y CARDINALIDADES ====================
# En notación crow's foot / IDEF1X:
# arrowtail/head: 'tee' representa 1 (|), 'crow' representa muchos (>), 'odot' representa cero (o)

def rel_1_a_muchos(origen, destino, label=""):
    kwargs = {'arrowhead': 'crowodot', 'arrowtail': 'teetee', 'dir': 'both'}
    if label and label.strip():
        kwargs['xlabel'] = f' {label.strip()} '
    dot.edge(origen, destino, **kwargs)

def rel_1_a_1(origen, destino, label=""):
    kwargs = {'arrowhead': 'teeodot', 'arrowtail': 'teetee', 'dir': 'both'}
    if label and label.strip():
        kwargs['xlabel'] = f' {label.strip()} '
    dot.edge(origen, destino, **kwargs)

# Conexiones
rel_1_a_muchos('REGIMENES_FISCALES', 'CONFIGURACION_EMISOR_CSD')
rel_1_a_muchos('REGIMENES_FISCALES', 'REGIMEN_USO_CFDI')
rel_1_a_muchos('USOS_CFDI', 'REGIMEN_USO_CFDI')

rel_1_a_muchos('REGIMENES_FISCALES', 'CLIENTES')
rel_1_a_muchos('USOS_CFDI', 'CLIENTES')

rel_1_a_muchos('CATEGORIAS', 'PRODUCTOS_SERVICIOS')
rel_1_a_muchos('PROVEEDORES', 'PRODUCTOS_SERVICIOS')
rel_1_a_muchos('UNIDADES_MEDIDA', 'PRODUCTOS_SERVICIOS')
rel_1_a_muchos('CLAVES_PRODUCTOS_SAT', 'PRODUCTOS_SERVICIOS')
rel_1_a_muchos('OBJETOS_IMPUESTO', 'PRODUCTOS_SERVICIOS')

rel_1_a_muchos('USUARIOS_EMPLEADOS', 'VENTAS')
rel_1_a_muchos('USUARIOS_EMPLEADOS', 'BITACORA')
rel_1_a_muchos('CLIENTES', 'VENTAS')

rel_1_a_muchos('FORMAS_PAGO', 'VENTAS')
rel_1_a_muchos('METODOS_PAGO', 'VENTAS')

rel_1_a_muchos('VENTAS', 'VENTAS_DETALLE')
rel_1_a_muchos('PRODUCTOS_SERVICIOS', 'VENTAS_DETALLE')

rel_1_a_1('VENTAS', 'FACTURAS_CFDI')
rel_1_a_muchos('MOTIVOS_CANCELACION', 'FACTURAS_CFDI')

# Generar archivo
ruta_salida = dot.render(cleanup=True)
ruta_absoluta = os.path.abspath(ruta_salida)
print(f"Diagrama generado con éxito en: {ruta_absoluta}")
