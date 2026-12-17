const express = require('express');
const db = require('../db');

const router = express.Router();

// Respuesta única para códigos malos, cédulas ya registradas o repetidas.
// Nunca dice cuál fue la causa.
const MENSAJE_NEUTRO = 'No fue posible completar esta invitación.';

function respuestaNeutra(res) {
  return res.status(400).json({ mensaje: MENSAJE_NEUTRO });
}

// Ruta pública: la persona invitada no tiene cuenta
router.post('/', async (req, res) => {
  const { codigo, cedula, nombres, apellidos, acepta_datos } = req.body || {};

  // 1. Todos los campos son obligatorios (y los textos deben ser texto)
  const textosValidos = [codigo, cedula, nombres, apellidos].every(
    (v) => typeof v === 'string' && v.trim() !== ''
  );
  if (!textosValidos || acepta_datos === undefined || acepta_datos === null) {
    return res.status(400).json({ mensaje: 'Completa todos los campos.' });
  }

  const cedulaLimpia = cedula.trim();
  const nombresLimpios = nombres.trim();
  const apellidosLimpios = apellidos.trim();

  // 2. Cédula de 10 dígitos
  if (!/^\d{10}$/.test(cedulaLimpia)) {
    return res.status(400).json({ mensaje: 'La cédula debe tener 10 dígitos.' });
  }

  // 3. Nombres y apellidos entre 2 y 100 caracteres
  if (
    nombresLimpios.length < 2 || nombresLimpios.length > 100 ||
    apellidosLimpios.length < 2 || apellidosLimpios.length > 100
  ) {
    return res.status(400).json({ mensaje: 'Revisa tus nombres y apellidos.' });
  }

  // 4. Debe aceptar el tratamiento de datos (exactamente true)
  if (acepta_datos !== true) {
    return res.status(400).json({ mensaje: 'Debes aceptar el tratamiento de tus datos para continuar.' });
  }

  try {
    // 5. Socio que invita
    const [socios] = await db.query(
      "SELECT id FROM usuarios WHERE codigo_referido = ? AND rol = 'socio' AND estado = 'activa'",
      [codigo.trim()]
    );
    if (socios.length === 0) return respuestaNeutra(res);

    // 6. La cédula no debe ser de un usuario existente
    const [usuarios] = await db.query('SELECT id FROM usuarios WHERE identificacion = ?', [cedulaLimpia]);
    if (usuarios.length > 0) return respuestaNeutra(res);

    // 7. La cédula no debe haber sido invitada antes
    const [referidos] = await db.query('SELECT id FROM referidos WHERE cedula = ?', [cedulaLimpia]);
    if (referidos.length > 0) return respuestaNeutra(res);

    // 8. El servidor decide todo: el estado queda 'registrado' por defecto
    await db.query(
      'INSERT INTO referidos (cedula, nombres, apellidos, invitado_por) VALUES (?, ?, ?, ?)',
      [cedulaLimpia, nombresLimpios, apellidosLimpios, socios[0].id]
    );

    // 10. Éxito, sin datos de la persona ni del socio
    res.status(201).json({
      mensaje:
        'Tu invitación quedó registrada. Para completar el proceso, acércate a la Cooperativa Padre Julián Lorente y abre tu cuenta de socio.',
    });
  } catch (error) {
    // 9. Dos envíos a la vez con la misma cédula
    if (error.code === 'ER_DUP_ENTRY') return respuestaNeutra(res);
    // Solo el código del error: el mensaje o el SQL podrían traer la cédula
    console.error('Error en POST /api/invitaciones:', error.code);
    res.status(500).json({ mensaje: 'Error del servidor.' });
  }
});

module.exports = router;
