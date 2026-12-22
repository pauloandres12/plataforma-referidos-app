const express = require('express');
const db = require('../db');
const { verificarToken, soloRol } = require('../middleware/auth');

const router = express.Router();

// Solo los socios tienen notificaciones. El usuario sale siempre de la sesión (req.usuario.id)
router.use(verificarToken, soloRol('socio'));

function errorServidor(res, error) {
  console.error(error.code);
  res.status(500).json({ mensaje: 'Error del servidor.' });
}

// Valida el id de la ruta: entero positivo
function validarId(req, res, next) {
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res.status(400).json({ mensaje: 'Identificador no válido.' });
  }
  next();
}

// Las últimas 30 notificaciones y el total de no leídas
router.get('/', async (req, res) => {
  try {
    const [filas] = await db.query(
      `SELECT id, tipo, titulo, mensaje, publicacion_id, leida, creada_en
       FROM notificaciones
       WHERE usuario_id = ?
       ORDER BY creada_en DESC, id DESC
       LIMIT 30`,
      [req.usuario.id]
    );
    const [conteo] = await db.query(
      'SELECT COUNT(*) AS total FROM notificaciones WHERE usuario_id = ? AND leida = FALSE',
      [req.usuario.id]
    );
    const notificaciones = filas.map((f) => ({ ...f, leida: Boolean(f.leida) }));
    res.json({ notificaciones, no_leidas: Number(conteo[0].total) });
  } catch (error) {
    errorServidor(res, error);
  }
});

// Marcar todas como leídas (va antes de la ruta con :id)
router.patch('/leer-todas', async (req, res) => {
  try {
    await db.query('UPDATE notificaciones SET leida = TRUE WHERE usuario_id = ? AND leida = FALSE', [
      req.usuario.id,
    ]);
    res.json({ mensaje: 'Notificaciones marcadas como leídas.' });
  } catch (error) {
    errorServidor(res, error);
  }
});

// Marcar una notificación como leída. Si no existe o es de otro usuario, 404
router.patch('/:id/leida', validarId, async (req, res) => {
  try {
    const [filas] = await db.query('SELECT id FROM notificaciones WHERE id = ? AND usuario_id = ?', [
      req.params.id,
      req.usuario.id,
    ]);
    if (filas.length === 0) {
      return res.status(404).json({ mensaje: 'Notificación no encontrada.' });
    }
    await db.query('UPDATE notificaciones SET leida = TRUE WHERE id = ? AND usuario_id = ?', [
      req.params.id,
      req.usuario.id,
    ]);
    res.json({ mensaje: 'Notificación marcada como leída.' });
  } catch (error) {
    errorServidor(res, error);
  }
});

module.exports = router;
