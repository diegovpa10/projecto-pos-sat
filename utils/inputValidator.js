/**
 * Utilidades centralizadas de validación de entradas de texto, códigos y formatos
 * para proteger los catálogos contra cadenas basura, caracteres inválidos o desbordamientos.
 */

const REGEX_TEXTO_COMERCIAL = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,\-&()/]+$/;
const REGEX_REPETICION_EXCESIVA = /(.)\1{4,}/i;
const REGEX_DOS_LETRAS = /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ].*[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/;
const REGEX_CODIGO_INTERNO = /^[A-Z0-9][A-Z0-9_-]{1,18}[A-Z0-9]$/;
const REGEX_EMAIL = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const REGEX_TELEFONO = /^[0-9+\-\s()]{7,15}$/;

/**
 * Valida nombres de productos, razones sociales, proveedores o categorías.
 */
function validarTextoComercial(valor, nombreCampo, { min = 3, max = 120, requerido = true } = {}) {
  if (valor === undefined || valor === null || String(valor).trim() === '') {
    if (!requerido) return { valido: true, valor: null };
    return { valido: false, mensaje: `El campo '${nombreCampo}' es obligatorio.` };
  }

  const limpio = String(valor).trim();

  if (limpio.length < min || limpio.length > max) {
    return {
      valido: false,
      mensaje: `El campo '${nombreCampo}' debe tener entre ${min} y ${max} caracteres (actual: ${limpio.length}).`
    };
  }

  if (!REGEX_TEXTO_COMERCIAL.test(limpio)) {
    return {
      valido: false,
      mensaje: `El campo '${nombreCampo}' contiene caracteres especiales no permitidos (como @, *, ?, ¡, ], etc.).`
    };
  }

  if (!REGEX_DOS_LETRAS.test(limpio)) {
    return {
      valido: false,
      mensaje: `El campo '${nombreCampo}' debe contener texto legible con al menos 2 letras.`
    };
  }

  if (REGEX_REPETICION_EXCESIVA.test(limpio)) {
    return {
      valido: false,
      mensaje: `El campo '${nombreCampo}' contiene demasiados caracteres repetidos consecutivos.`
    };
  }

  return { valido: true, valor: limpio };
}

/**
 * Valida código interno de producto (ej. PROD-099, BEB_001, SKU123).
 * Permite letras mayúsculas, números, guion (-) y guion bajo (_), de 3 a 20 caracteres.
 */
function validarCodigoInterno(codigo) {
  if (!codigo || typeof codigo !== 'string' || !codigo.trim()) {
    return { valido: false, mensaje: 'El código interno es obligatorio.' };
  }

  const limpio = codigo.trim().toUpperCase();
  if (!REGEX_CODIGO_INTERNO.test(limpio)) {
    return {
      valido: false,
      mensaje: 'El código interno debe tener entre 3 y 20 caracteres, iniciar y terminar con letra o número, y solo usar A-Z, 0-9, "-" o "_" (ej. PROD-099).'
    };
  }

  if (REGEX_REPETICION_EXCESIVA.test(limpio)) {
    return {
      valido: false,
      mensaje: 'El código interno contiene demasiados caracteres repetidos consecutivos.'
    };
  }

  return { valido: true, valor: limpio };
}

function validarEmailOpcional(email) {
  if (email === undefined || email === null || String(email).trim() === '') {
    return { valido: true, valor: null };
  }
  const limpio = String(email).replace(/[\r\n]/g, '').trim().toLowerCase();
  if (limpio.length > 120 || !REGEX_EMAIL.test(limpio)) {
    return { valido: false, mensaje: 'El formato del correo electrónico no es válido.' };
  }
  return { valido: true, valor: limpio };
}

function validarTelefonoOpcional(telefono) {
  if (telefono === undefined || telefono === null || String(telefono).trim() === '') {
    return { valido: true, valor: null };
  }
  const limpio = String(telefono).trim();
  if (!REGEX_TELEFONO.test(limpio)) {
    return {
      valido: false,
      mensaje: 'El teléfono debe tener entre 7 y 15 caracteres (solo números, espacios, +, - y paréntesis).'
    };
  }
  return { valido: true, valor: limpio };
}

module.exports = {
  validarTextoComercial,
  validarCodigoInterno,
  validarEmailOpcional,
  validarTelefonoOpcional
};
