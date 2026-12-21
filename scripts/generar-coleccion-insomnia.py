#!/usr/bin/env python3
"""Genera docs/insomnia-troletrace.json: colección de Insomnia (export v4) con REST + SOAP.
Importar en Insomnia: Application › Import › From File. El token se toma solo de la respuesta del login."""
import base64, json, pathlib

WS = 'wrk_troletrace'
items = [{'_id': WS, '_type': 'workspace', 'name': 'TroleTrace CRM (LP2)', 'scope': 'collection',
          'description': 'REST (JWT) y SOAP del proyecto TroleTrace. Corre primero «Login admin» y «Login usuario».'}]
items.append({'_id': 'env_base', '_type': 'environment', 'parentId': WS, 'name': 'Base', 'data': {
    'base_url': 'http://localhost:8080', 'admin_user': 'admin', 'admin_password': 'Admin123!',
    'usuario_user': 'usuario', 'usuario_password': 'Usuario123!',
    'soap_sistema': 'EPMTPQ-CONTADORES', 'soap_clave': 'Contadores-Dev-2026', 'id_carga': '1',
    'token_usuario': '', 'token_rol_cambiado': ''}})
SCRIPT_ROL = (pathlib.Path(__file__).resolve().parent / 'insomnia-rol-cambiado.js').read_text(encoding='utf-8')

def token(req):
    ruta = base64.b64encode(b'$.data.token').decode()
    return "{% response 'body', '" + req + "', 'b64::" + ruta + "::46b', 'when-expired', 3600 %}"

TOKEN_ADMIN, TOKEN_USUARIO = token('req_login_admin'), token('req_login_usuario')
carpetas, orden = {}, [0]

def carpeta(nombre, desc=''):
    fid = 'fld_' + str(len(carpetas) + 1)
    carpetas[nombre] = fid
    items.append({'_id': fid, '_type': 'request_group', 'parentId': WS, 'name': nombre, 'description': desc})
    return fid

def req(fid, nombre, metodo, url, cuerpo=None, auth=TOKEN_ADMIN, rid=None, desc='', xml=False, accion=None, despues=None):
    orden[0] += 1
    r = {'_id': rid or f'req_{orden[0]}', '_type': 'request', 'parentId': fid, 'name': nombre, 'method': metodo,
         'url': '{{ _.base_url }}' + url, 'description': desc, 'metaSortKey': orden[0], 'headers': [], 'body': {},
         'authentication': {'type': 'bearer', 'token': auth} if auth else {}}
    if cuerpo is not None and xml:
        r['body'] = {'mimeType': 'text/xml', 'text': cuerpo}
        r['headers'] = [{'name': 'Content-Type', 'value': 'text/xml; charset=utf-8'},
                        {'name': 'SOAPAction', 'value': f'"urn:troletrace:afluencia:v1/{accion}"'}]
    elif cuerpo is not None:
        r['body'] = {'mimeType': 'application/json', 'text': json.dumps(cuerpo, ensure_ascii=False, indent=2)}
        r['headers'] = [{'name': 'Content-Type', 'value': 'application/json'}]
    if despues:
        r['afterResponseScript'] = despues
    items.append(r)

f = carpeta('1. Seguridad (JWT)', '401 sin token o token alterado, 403 por rol.')
req(f, 'Login admin', 'POST', '/api/v1/auth/login', {'username': '{{ _.admin_user }}', 'password': '{{ _.admin_password }}'}, auth=None, rid='req_login_admin')
req(f, 'Login usuario', 'POST', '/api/v1/auth/login', {'username': '{{ _.usuario_user }}', 'password': '{{ _.usuario_password }}'}, auth=None, rid='req_login_usuario',
    despues=SCRIPT_ROL, desc='Al responder, su script guarda token_usuario y token_rol_cambiado (el mismo token con "rol":"ADMIN" y la firma vieja). Mira la consola del script.')
req(f, 'Login con clave mala → 401', 'POST', '/api/v1/auth/login', {'username': 'admin', 'password': 'equivocada'}, auth=None)
req(f, 'Mi sesión (GET /auth/me)', 'GET', '/api/v1/auth/me')
req(f, 'Sin token → 401', 'GET', '/api/v1/paradas', auth=None)
req(f, 'Token alterado → 401', 'GET', '/api/v1/paradas', auth='eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiIsInJvbCI6IkFETUlOIn0.firma-falsa')
req(f, 'Rol USUARIO en /usuarios → 403', 'GET', '/api/v1/usuarios', auth=TOKEN_USUARIO,
    desc='Token válido de la cuenta usuario: el servidor confía en él y lee su rol. USUARIO no alcanza para /usuarios → 403.')
req(f, 'Rol cambiado a ADMIN dentro del token → 401', 'GET', '/api/v1/usuarios', auth='{{ _.token_rol_cambiado }}',
    desc='Corre antes «Login usuario». Es el token de la cuenta usuario con "rol":"USUARIO" cambiado a "rol":"ADMIN" en la carga y la firma original. '
         'El servidor recalcula HMAC-SHA256(cabecera.carga) con TROLETRACE_JWT_SECRET, no coincide con la firma → 401 TOKEN_INVALIDO '
         '"La firma no coincide: el token fue alterado" (JwtService.verificar). Para hacerlo a mano: copia token_usuario, pégalo en jwt.io, '
         'cambia el rol y pega el resultado en Auth › Bearer.')
req(f, '¿Usuario disponible? (validación asíncrona)', 'GET', '/api/v1/auth/disponible?username=admin', auth=None)

f = carpeta('2. Paradas (CRUD)', '201 + Location, 400 con errores por campo, 404, 204.')
req(f, 'Listar paradas', 'GET', '/api/v1/paradas')
req(f, 'Ver parada 1', 'GET', '/api/v1/paradas/1')
req(f, 'Ver parada que no existe → 404', 'GET', '/api/v1/paradas/99999')
parada = {'codigo': 'TR-90', 'nombre': 'Parada de prueba', 'tipo': 'PARADA', 'orden': 90, 'latitud': -0.2201,
          'longitud': -78.5123, 'kmDesdeLabrador': 9.5, 'capacidad': 120, 'sector': 'CENTRO', 'activa': True}
req(f, 'Crear parada → 201 + Location', 'POST', '/api/v1/paradas', parada)
req(f, 'Crear parada repetida → 409', 'POST', '/api/v1/paradas', parada)
req(f, 'Crear parada inválida → 400 (campos)', 'POST', '/api/v1/paradas', {'codigo': '', 'nombre': 'X', 'tipo': 'AVION', 'orden': 0, 'latitud': 200, 'longitud': -78.5, 'capacidad': 0, 'sector': 'ESTE'})
req(f, 'Editar parada', 'PUT', '/api/v1/paradas/1', None, desc='Copia el cuerpo de «Ver parada 1» y cambia la capacidad.')
req(f, 'Borrar parada → 204', 'DELETE', '/api/v1/paradas/36')

f = carpeta('3. Rutas y unidades (1:N)', 'Una ruta tiene muchas unidades; la unidad elige su ruta y su parada actual (select dependiente).')
req(f, 'Listar rutas', 'GET', '/api/v1/rutas')
req(f, 'Crear ruta con horario al revés → 400', 'POST', '/api/v1/rutas', {'codigo': 'X9', 'nombre': 'Prueba', 'paradaOrigenId': 1, 'paradaDestinoId': 35, 'frecuenciaMin': 5, 'velocidadKmh': 18, 'horaInicio': '22:00', 'horaFin': '06:00', 'tarifa': 0.35, 'activa': True})
req(f, 'Listar unidades', 'GET', '/api/v1/unidades')
req(f, 'Crear unidad con ocupación > capacidad → 400', 'POST', '/api/v1/unidades', {'codigo': 'TB-999', 'rutaId': 1, 'capacidad': 180, 'ocupacion': 250, 'estado': 'OPERATIVA', 'paradaActualId': 1})

f = carpeta('4. Afluencia (paginada en el servidor)')
req(f, 'Página 0, 20 filas', 'GET', '/api/v1/afluencias?pagina=0&tamano=20', desc='Total en la cabecera X-Total-Count.')
req(f, 'Filtrar por parada y fuente SOAP', 'GET', '/api/v1/afluencias?paradaId=28&fuente=SOAP&pagina=0&tamano=20')

f = carpeta('5. Abordaje (transacción JDBC)', 'Todo o nada: ocupación de la unidad + afluencia + abordaje + alerta. Si algo falla, rollback y 409.')
req(f, 'Registrar abordaje → 201', 'POST', '/api/v1/abordajes', {'unidadId': 1, 'paradaId': 5, 'suben': 20, 'bajan': 5, 'quedanEsperando': 12, 'sentido': 'SN'})
req(f, 'Abordaje que excede la capacidad → 409 (rollback)', 'POST', '/api/v1/abordajes', {'unidadId': 1, 'paradaId': 5, 'suben': 300, 'bajan': 0, 'quedanEsperando': 0, 'sentido': 'SN'})
req(f, 'Abordaje sin movimiento → 400 (validación cruzada)', 'POST', '/api/v1/abordajes', {'unidadId': 1, 'paradaId': 5, 'suben': 0, 'bajan': 0, 'quedanEsperando': 3, 'sentido': 'SN'})
req(f, 'Listar abordajes', 'GET', '/api/v1/abordajes?pagina=0&tamano=20')

f = carpeta('6. Cargas recibidas (REST)', 'Lo que el sistema externo mandó por SOAP, visto desde el front principal.')
req(f, 'Listar cargas', 'GET', '/api/v1/cargas')
req(f, 'Ver carga', 'GET', '/api/v1/cargas/{{ _.id_carga }}')
req(f, 'Errores de la carga (con número de línea)', 'GET', '/api/v1/cargas/{{ _.id_carga }}/errores?pagina=0&tamano=50')

def sobre(cuerpo, sistema='{{ _.soap_sistema }}', clave='{{ _.soap_clave }}'):
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" '
            'xmlns:t="urn:troletrace:afluencia:v1">\n  <soap:Header><t:Credencial><t:sistema>' + sistema + '</t:sistema><t:clave>' + clave +
            '</t:clave></t:Credencial></soap:Header>\n  <soap:Body>\n' + cuerpo + '\n  </soap:Body>\n</soap:Envelope>')

def reg(linea, codigo, fecha, personas, sentido='SN'):
    return (f'      <t:registro linea="{linea}"><t:codigoParada>{codigo}</t:codigoParada><t:fechaHora>{fecha}</t:fechaHora>'
            f'<t:personasEspera>{personas}</t:personasEspera><t:sentido>{sentido}</t:sentido></t:registro>')

lote = '\n'.join([reg(2, 'TR-01', '2026-11-23T07:00:00', 85), reg(3, 'TR-02', '2026-11-23T07:00:00', 40),
                  reg(4, 'TR-01', '2026-11-23T07:00:00', 85), reg(5, 'TR-99', '2026-11-23T07:05:00', 10),
                  reg(6, 'TR-03', '2026-11-23T07:05:00', 'muchos'), reg(7, 'TR-04', '2026-11-23T07:05:00', 30, 'EO')])
f = carpeta('7. SOAP (sistema externo)', 'POST /ws/afluencia con Content-Type text/xml. Credencial en la cabecera del sobre.')
req(f, 'WSDL', 'GET', '/ws/afluencia?wsdl', auth=None)
req(f, 'EnviarLote (6 filas: 2 válidas, 1 duplicada, 3 rechazadas)', 'POST', '/ws/afluencia', sobre(
    '    <t:EnviarLoteRequest><t:archivo>insomnia.csv</t:archivo><t:totalFilas>6</t:totalFilas><t:numeroLote>1</t:numeroLote>'
    '<t:ultimo>true</t:ultimo>\n    <t:registros>\n' + lote + '\n    </t:registros></t:EnviarLoteRequest>'), auth=None, xml=True, accion='EnviarLote',
    desc='La respuesta trae insertados, duplicados y rechazados, y cada fila con problema con su número de línea.')
req(f, 'ConsultarCarga', 'POST', '/ws/afluencia', sobre('    <t:ConsultarCargaRequest><t:idCarga>{{ _.id_carga }}</t:idCarga><t:maxErrores>50</t:maxErrores></t:ConsultarCargaRequest>'),
    auth=None, xml=True, accion='ConsultarCarga')
req(f, 'Credencial inválida → SOAP Fault', 'POST', '/ws/afluencia', sobre('    <t:ConsultarCargaRequest><t:idCarga>1</t:idCarga></t:ConsultarCargaRequest>', clave='clave-falsa'),
    auth=None, xml=True, accion='ConsultarCarga')
req(f, 'Lote mal formado → SOAP Fault LOTE_INVALIDO', 'POST', '/ws/afluencia', sobre(
    '    <t:EnviarLoteRequest><t:numeroLote>1</t:numeroLote><t:ultimo>true</t:ultimo><t:registros></t:registros></t:EnviarLoteRequest>'),
    auth=None, xml=True, accion='EnviarLote')

for i in items:
    if i['_type'] == 'request_group':
        i['metaSortKey'] = int(i['_id'].split('_')[1])
salida = {'_type': 'export', '__export_format': 4, '__export_source': 'troletrace.generador', 'resources': items}
destino = pathlib.Path(__file__).resolve().parent.parent / 'docs' / 'insomnia-troletrace.json'
destino.write_text(json.dumps(salida, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(destino, len([i for i in items if i['_type'] == 'request']), 'peticiones')
