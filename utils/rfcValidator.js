/**
 * Validador de RFC según las reglas del SAT (CFDI 4.0)
 */

const REGEX_FISICA = /^[A-Z&Ñ]{4}[0-9]{6}[A-Z0-9]{3}$/;
const REGEX_MORAL = /^[A-Z&Ñ]{3}[0-9]{6}[A-Z0-9]{3}$/;
const RFC_GENERICO_NACIONAL = 'XAXX010101000';
const RFC_GENERICO_EXTRANJERO = 'XEXX010101000';

function validarRFC(rfcInput) {
  if (!rfcInput || typeof rfcInput !== 'string') {
    return {
      valido: false,
      tipo: null,
      mensaje: 'El RFC es requerido y debe ser una cadena de texto.'
    };
  }

  const rfc = rfcInput.trim().toUpperCase();

  // 1. Genérico Nacional (Público en general)
  if (rfc === RFC_GENERICO_NACIONAL) {
    return {
      valido: true,
      tipo: 'GENERICO_NACIONAL',
      rfc,
      mensaje: 'RFC genérico nacional para público en general / ventas globales.'
    };
  }

  // 2. Genérico Extranjero
  if (rfc === RFC_GENERICO_EXTRANJERO) {
    return {
      valido: true,
      tipo: 'GENERICO_EXTRANJERO',
      rfc,
      mensaje: 'RFC genérico para clientes extranjeros.'
    };
  }

  // 3. Persona Física (13 caracteres)
  if (rfc.length === 13) {
    if (REGEX_FISICA.test(rfc)) {
      return {
        valido: true,
        tipo: 'PERSONA_FISICA',
        rfc,
        mensaje: 'RFC válido de Persona Física (13 caracteres).'
      };
    }
    return {
      valido: false,
      tipo: null,
      rfc,
      mensaje: 'Estructura inválida para Persona Física: se requieren 4 letras, 6 dígitos de fecha (AAMMDD) y 3 caracteres de homoclave.'
    };
  }

  // 4. Persona Moral (12 caracteres)
  if (rfc.length === 12) {
    if (REGEX_MORAL.test(rfc)) {
      return {
        valido: true,
        tipo: 'PERSONA_MORAL',
        rfc,
        mensaje: 'RFC válido de Persona Moral (12 caracteres).'
      };
    }
    return {
      valido: false,
      tipo: null,
      rfc,
      mensaje: 'Estructura inválida para Persona Moral: se requieren 3 letras, 6 dígitos de fecha (AAMMDD) y 3 caracteres de homoclave.'
    };
  }

  return {
    valido: false,
    tipo: null,
    rfc,
    mensaje: `Longitud de RFC inválida (${rfc.length} caracteres). Debe contener 12 (Moral) o 13 (Física / Genérico) caracteres.`
  };
}

module.exports = {
  validarRFC,
  RFC_GENERICO_NACIONAL,
  RFC_GENERICO_EXTRANJERO
};
