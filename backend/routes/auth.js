const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../db');
const { verificarToken, soloRol } = require('../middleware/auth');

const router = express.Router();

const PRODUCTOS = ['ahorro', 'credito', 'inversion'];

// Crea un código como JUAN-7F3K a partir del primer nombre
function generarCodigo(nombres) {
  const base = nombres
    .trim()
    .split(' ')[0]
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 10) || 'SOCIO';
  const sufijo = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${base}-${sufijo}`;
}

router.post('/registro', async (req, res) => {
  const {
    nombres,
    apellidos,
    identificacion,
    correo,
    telefono,
    producto_interes,
    contrasena,
    acepto_politica,
    codigo_invitacion,
  } = req.body;

  if (!nombres || !apellidos || !identificacion || !correo || !telefono || !producto_interes || !contrasena) {
    return res.status(400).json({ mensaje: 'Faltan campos obligatorios' });
  }

  if (!acepto_politica) {
    return res.status(400).json({ mensaje: 'Debes aceptar la política de privacidad' });
  }

  if (!/^\d{10}$/.test(identificacion)) {
    return res.status(400).json({ mensaje: 'La cédula debe tener 10 números' });
  }

  if (!PRODUCTOS.includes(producto_interes)) {
    return res.status(400).json({ mensaje: 'Selecciona un producto de interés válido' });
  }

  const contrasenaValida = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(contrasena);
  if (!contrasenaValida) {
    return res.status(400).json({ mensaje: 'La contraseña debe tener mínimo 8 caracteres, con letras y números' });
  }

  try {
    const [existentes] = await db.query(
      'SELECT id FROM usuarios WHERE correo = ? OR identificacion = ?',
      [correo, identificacion]
    );
    if (existentes.length > 0) {
      return res.status(409).json({ mensaje: 'El correo o la identificación ya están registrados' });
    }

    // Si llegó con enlace de invitación, buscamos al socio que lo invitó
    let referidoPor = null;
    if (codigo_invitacion) {
      const [invitantes] = await db.query(
        "SELECT id FROM usuarios WHERE codigo_referido = ? AND estado = 'activa' AND rol = 'socio'",
        [codigo_invitacion]
      );
      if (invitantes.length === 0) {
        return res.status(400).json({ mensaje: 'El enlace de invitación no es válido' });
      }
      referidoPor = invitantes[0].id;
    }

    // Con invitación válida: referido activo. Sin invitación: socio pendiente
    const rol = referidoPor ? 'referido' : 'socio';
    const estado = referidoPor ? 'activa' : 'pendiente';

    const hash = await bcrypt.hash(contrasena, 10);

    // Reintenta si por casualidad el código generado ya existe
    for (let intento = 0; intento < 5; intento++) {
      try {
        await db.query(
          `INSERT INTO usuarios
            (nombres, apellidos, identificacion, correo, telefono, producto_interes,
             contrasena_hash, codigo_referido, referido_por, rol, estado, acepto_politica)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
          [nombres, apellidos, identificacion, correo, telefono, producto_interes,
            hash, generarCodigo(nombres), referidoPor, rol, estado]
        );
        return res.status(201).json({
          mensaje: referidoPor
            ? 'Tu cuenta de referido está lista. Ya puedes iniciar sesión.'
            : 'Registro exitoso. Tu cuenta está pendiente de verificación por la Cooperativa.',
        });
      } catch (error) {
        const codigoRepetido = error.code === 'ER_DUP_ENTRY' && error.message.includes('codigo_referido');
        if (!codigoRepetido) throw error;
      }
    }
    res.status(500).json({ mensaje: 'No se pudo generar el código de referido, intenta de nuevo' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

router.get('/invitacion/:codigo', async (req, res) => {
  try {
    const [filas] = await db.query(
      "SELECT nombres, apellidos FROM usuarios WHERE codigo_referido = ? AND estado = 'activa' AND rol = 'socio'",
      [req.params.codigo]
    );
    if (filas.length === 0) {
      return res.status(404).json({ mensaje: 'El enlace de invitación no es válido' });
    }
    res.json({ invitante: filas[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

router.post('/login', async (req, res) => {
  const { correo, contrasena } = req.body;

  if (!correo || !contrasena) {
    return res.status(400).json({ mensaje: 'Ingresa tu correo y contraseña' });
  }

  try {
    const [filas] = await db.query(
      'SELECT id, nombres, rol, estado, contrasena_hash FROM usuarios WHERE correo = ?',
      [correo]
    );
    const usuario = filas[0];

    const contrasenaCorrecta = usuario && (await bcrypt.compare(contrasena, usuario.contrasena_hash));
    if (!contrasenaCorrecta) {
      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos' });
    }

    if (usuario.estado === 'pendiente') {
      return res.status(403).json({ mensaje: 'Tu cuenta está pendiente de verificación por la Cooperativa' });
    }
    if (usuario.estado === 'inactiva') {
      return res.status(403).json({ mensaje: 'Tu cuenta está inactiva. Contacta a la Cooperativa' });
    }

    const token = jwt.sign({ id: usuario.id, rol: usuario.rol }, process.env.JWT_SECRET, {
      expiresIn: '30m',
    });

    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 30 * 60 * 1000,
    });

    res.json({
      mensaje: 'Inicio de sesión correcto',
      usuario: { id: usuario.id, nombres: usuario.nombres, rol: usuario.rol },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ mensaje: 'Sesión cerrada' });
});

// Datos del usuario con sesión, su código de referido y cuántas personas invitó
router.get('/yo', verificarToken, async (req, res) => {
  try {
    const [filas] = await db.query(
      `SELECT u.id, u.nombres, u.apellidos, u.correo, u.rol, u.estado, u.codigo_referido,
              (SELECT COUNT(*) FROM usuarios r WHERE r.referido_por = u.id) AS invitados,
              (SELECT COUNT(*) FROM usuarios r WHERE r.referido_por = u.id AND r.rol = 'socio' AND r.estado = 'activa') AS invitados_activos,
              (SELECT COALESCE(SUM(m.puntos), 0) FROM movimientos_puntos m WHERE m.usuario_id = u.id) AS puntos
       FROM usuarios u WHERE u.id = ?`,
      [req.usuario.id]
    );
    if (filas.length === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }
    // MySQL devuelve SUM() como texto
    res.json({ usuario: { ...filas[0], puntos: Number(filas[0].puntos) } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

// Personas que invitó el socio con sesión. Sin cédula, correo ni teléfono (LOPDP)
router.get('/mis-referidos', verificarToken, soloRol('socio'), async (req, res) => {
  try {
    const [filas] = await db.query(
      `SELECT nombres, apellidos, producto_interes, rol, estado, creado_en,
              (SELECT COALESCE(SUM(m.puntos), 0) FROM movimientos_puntos m
               WHERE m.referido_id = usuarios.id AND m.usuario_id = ?) AS puntos
       FROM usuarios WHERE referido_por = ? ORDER BY creado_en DESC`,
      [req.usuario.id, req.usuario.id]
    );
    const referidos = filas.map((f) => ({
      nombres: f.nombres,
      apellidos: f.apellidos,
      producto: f.producto_interes,
      fecha: f.creado_en,
      etapa: f.rol === 'socio' && f.estado === 'activa' ? 'efectivo' : 'registrado',
      puntos: Number(f.puntos),
    }));
    res.json({ referidos });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

module.exports = router;