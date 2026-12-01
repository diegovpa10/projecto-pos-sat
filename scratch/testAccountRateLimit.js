const { registrarFalloCuenta, verificarBloqueoCuenta, limpiarFalloCuenta } = require('../middlewares/rateLimit.middleware');

console.log('--- TEST UNITARIO: BLOQUEO POR CUENTA (ANTI-FUERZA BRUTA DISTRIBUIDA) ---');
const usuario = 'cajero_test';

// Simulamos 4 fallos consecutivos
for (let i = 1; i <= 4; i++) {
  registrarFalloCuenta(usuario);
}

// En el 4to fallo todavía no debe estar bloqueado
let bloqueado = false;
verificarBloqueoCuenta({ body: { usuario } }, { status: () => ({ json: () => { bloqueado = true; } }) }, () => {
  console.log('Intento 4: Cuenta permitida para seguir intentando (Correcto).');
});

// Registramos el 5to fallo
registrarFalloCuenta(usuario);

// En el 5to fallo debe bloquearse
let respuestaBloqueo = null;
const mockRes = {
  status: (code) => {
    return {
      json: (data) => {
        respuestaBloqueo = { code, data };
      }
    };
  }
};

verificarBloqueoCuenta({ body: { usuario } }, mockRes, () => {
  console.log('Error: no debería pasar a next()');
});

if (respuestaBloqueo && respuestaBloqueo.code === 429) {
  console.log('Intento 5: BLOQUEADO CON ÉXITO (HTTP 429):', respuestaBloqueo.data.mensaje);
} else {
  console.error('Fallo en prueba de bloqueo:', respuestaBloqueo);
}

// Limpiar fallo tras login exitoso
limpiarFalloCuenta(usuario);
let permitidaPostExito = false;
verificarBloqueoCuenta({ body: { usuario } }, mockRes, () => {
  permitidaPostExito = true;
});
console.log('Tras login exitoso, ¿cuenta desbloqueada?:', permitidaPostExito);

process.exit(0);
