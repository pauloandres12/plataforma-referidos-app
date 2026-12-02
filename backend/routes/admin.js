const express = require('express');
const db = require('../db');
const { verificarToken } = require('../middleware/auth');

const router = express.Router();

const PUNTOS_POR_REFERIDO = 200; // Valor provisional: lo definirá la Cooperativa

// Solo el administrador puede usar estas rutas (RNF02)
function soloAdmin(req, res, next) {
  if (req.usuario.rol !== 'administrador') {
    return res.status(403).json({ mensaje: 'No tienes permiso para esta acción' });
  }
  next();
}

router.use(verificarToken, soloAdmin);

// Lista de usuarios con quién los invitó
router.get('/usuarios', async (req, res) => {
  try {
    const [filas] = await db.query(
      `SELECT u.id, u.nombres, u.apellidos, u.identificacion, u.correo, u.telefono,
              u.producto_interes, u.rol, u.estado, u.codigo_referido, u.creado_en,
              CONCAT(i.nombres, ' ', i.apellidos) AS invitado_por
       FROM usuarios u
       LEFT JOIN usuarios i ON i.id = u.referido_por
       ORDER BY u.estado = 'pendiente' DESC, u.creado_en DESC`
    );
    res.json({ usuarios: filas });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

// Cambiar el estado de una cuenta: activa o inactiva
router.patch('/usuarios/:id/estado', async (req, res) => {
  const { estado } = req.body;
  if (!['activa', 'inactiva'].includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado no válido' });
  }
  if (Number(req.params.id) === req.usuario.id) {
    return res.status(400).json({ mensaje: 'No puedes cambiar el estado de tu propia cuenta' });
  }
  try {
    const [resultado] = await db.query('UPDATE usuarios SET estado = ? WHERE id = ?', [estado, req.params.id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }
    res.json({ mensaje: estado === 'activa' ? 'Cuenta activada' : 'Cuenta desactivada' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

// Convierte a un referido en socio y le da puntos a quien lo invitó
router.patch('/usuarios/:id/convertir', async (req, res) => {
  if (!/^\d+$/.test(req.params.id) || Number(req.params.id) <= 0) {
    return res.status(400).json({ mensaje: 'Id no válido' });
  }
  const id = Number(req.params.id);

  let conexion;
  try {
    conexion = await db.getConnection();
    await conexion.beginTransaction();

    const [filas] = await conexion.query(
      'SELECT id, rol, referido_por FROM usuarios WHERE id = ? FOR UPDATE',
      [id]
    );
    if (filas.length === 0) {
      await conexion.rollback();
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }
    const usuario = filas[0];
    if (usuario.rol !== 'referido') {
      await conexion.rollback();
      return res.status(400).json({ mensaje: 'Solo se puede convertir a un referido' });
    }

    await conexion.query("UPDATE usuarios SET rol = 'socio', estado = 'activa' WHERE id = ?", [id]);

    let puntosAcreditados = 0;
    if (usuario.referido_por !== null) {
      await conexion.query(
        `INSERT IGNORE INTO movimientos_puntos (usuario_id, puntos, motivo, referido_id)
         VALUES (?, ?, ?, ?)`,
        [usuario.referido_por, PUNTOS_POR_REFERIDO, 'referido_efectivo', id]
      );
      puntosAcreditados = PUNTOS_POR_REFERIDO;
    }

    await conexion.commit();
    res.json({ mensaje: 'Referido convertido en socio', puntos_acreditados: puntosAcreditados });
  } catch (error) {
    if (conexion) await conexion.rollback().catch(() => {});
    console.error(error);
    res.status(500).json({ mensaje: 'Error en el servidor' });
  } finally {
    if (conexion) conexion.release();
  }
});

module.exports = router;