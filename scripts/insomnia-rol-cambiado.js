// Script "después de la respuesta" de la petición «Login usuario» de Insomnia.
// Toma el token que devolvió el login, cambia "rol":"USUARIO" por "rol":"ADMIN" en la carga (payload)
// y deja la firma original. Guarda los dos en el entorno:
//   token_usuario       → el token tal como lo firmó el servidor
//   token_rol_cambiado  → el mismo token con el rol cambiado (la firma ya no corresponde)
// Lo usa la petición «Rol cambiado a ADMIN dentro del token → 401».
// generar-coleccion-insomnia.py copia este archivo dentro de docs/insomnia-troletrace.json.

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// Base64URL → bytes (sin depender de Buffer ni atob, que no siempre existen en el sandbox)
function decodificar(texto) {
  const bytes = [];
  let acumulado = 0;
  let bits = 0;
  for (const c of texto.replace(/=+$/, '')) {
    const v = ABC.indexOf(c.replace('+', '-').replace('/', '_'));
    if (v < 0) throw new Error('El token no es Base64URL');
    acumulado = (acumulado << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((acumulado >> bits) & 0xff);
    }
  }
  return bytes;
}

// bytes → Base64URL sin relleno, como en un JWT
function codificar(bytes) {
  let salida = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const cuantos = Math.min(3, bytes.length - i) + 1;
    for (let j = 0; j < cuantos; j++) salida += ABC[(n >> (18 - 6 * j)) & 63];
  }
  return salida;
}

// Reemplaza una secuencia de bytes ASCII por otra (el nombre del usuario puede tener tildes: se respeta su UTF-8)
function reemplazar(bytes, buscar, poner) {
  const b = [...buscar].map((c) => c.charCodeAt(0));
  for (let i = 0; i + b.length <= bytes.length; i++) {
    if (b.every((x, k) => bytes[i + k] === x)) {
      return [...bytes.slice(0, i), ...[...poner].map((c) => c.charCodeAt(0)), ...bytes.slice(i + b.length)];
    }
  }
  return null;
}

function cambiarRol(token) {
  const [cabecera, carga, firma] = token.split('.');
  const cambiada = reemplazar(decodificar(carga), '"rol":"USUARIO"', '"rol":"ADMIN"');
  if (!cambiada) throw new Error('El token no trae "rol":"USUARIO": inicia sesión con la cuenta usuario');
  return [cabecera, codificar(cambiada), firma].join('.');
}

if (typeof insomnia !== 'undefined') {
  const token = insomnia.response.json()?.data?.token;
  if (token) {
    const alterado = cambiarRol(token);
    insomnia.environment.set('token_usuario', token);
    insomnia.environment.set('token_rol_cambiado', alterado);
    console.log('Carga original:  ' + token.split('.')[1]);
    console.log('Carga cambiada:  ' + alterado.split('.')[1] + '   (misma firma)');
  }
} else if (typeof module !== 'undefined') {
  module.exports = { cambiarRol, decodificar, codificar };
}
