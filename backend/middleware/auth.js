const jwt = require('jsonwebtoken');
const db = require('../db');

async function verificarToken(req, res, next) {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ mensaje: 'Debes iniciar sesión' });
  }

  let datosToken;
  try {
    datosToken = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ mensaje: 'Sesión expirada. Inicia sesión de nuevo' });
  }

  // El token solo dice quién eres. El estado y el rol actuales se leen de la base de datos.
  let usuario;
  try {
    const [filas] = await db.query('SELECT rol, estado FROM usuarios WHERE id = ?', [datosToken.id]);
    usuario = filas[0];
  } catch (error) {
    console.error(error);
    return res.status(500).json({ mensaje: 'Error en el servidor' });
  }

  if (!usuario || usuario.estado !== 'activa') {
    res.clearCookie('token');
    return res.status(401).json({ mensaje: 'Tu cuenta ya no está activa' });
  }

  req.usuario = { id: datosToken.id, rol: usuario.rol };
  next();
}

function soloRol(...rolesPermitidos) {
  return (req, res, next) => {
    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return res.status(403).json({ mensaje: 'Acceso denegado' });
    }
    next();
  };
}

module.exports = { verificarToken, soloRol };