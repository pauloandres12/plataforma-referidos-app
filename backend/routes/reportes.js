const express = require('express');
const db = require('../db');
const { verificarToken, soloRol } = require('../middleware/auth');

const router = express.Router();

const MAX_FILAS = 1000;
const ESTADOS = ['todos', 'registrado', 'efectivo'];

router.use(verificarToken, soloRol('administrador'));

function errorServidor(res, error) {
  console.error(error.code);
  res.status(500).json({ mensaje: 'Error del servidor.' });
}

// Fecha AAAA-MM-DD que exista de verdad (no 2026-02-31)
function esFechaReal(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [anio, mes, dia] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

// Reporte de referidos con filtros por estado y fechas (solo administrador).
// Nunca devuelve la cédula del referido ni correo ni teléfono de nadie.
router.get('/referidos', async (req, res) => {
  const estado = req.query.estado === undefined ? 'todos' : req.query.estado;
  const { desde, hasta } = req.query;

  if (typeof estado !== 'string' || !ESTADOS.includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado no válido.' });
  }
  if (desde !== undefined && !esFechaReal(desde)) {
    return res.status(400).json({ mensaje: 'Fecha no válida.' });
  }
  if (hasta !== undefined && !esFechaReal(hasta)) {
    return res.status(400).json({ mensaje: 'Fecha no válida.' });
  }
  if (desde !== undefined && hasta !== undefined && desde > hasta) {
    return res.status(400).json({ mensaje: 'La fecha inicial no puede ser mayor que la final.' });
  }

  // El WHERE se arma solo con fragmentos fijos; los valores van como parámetros "?"
  const condiciones = [];
  const parametros = [];
  if (estado !== 'todos') {
    condiciones.push('r.estado = ?');
    parametros.push(estado);
  }
  if (desde !== undefined) {
    condiciones.push('r.creado_en >= ?');
    parametros.push(`${desde} 00:00:00`);
  }
  if (hasta !== undefined) {
    condiciones.push('r.creado_en <= ?');
    parametros.push(`${hasta} 23:59:59`);
  }
  const donde = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

  try {
    // Totales sobre todas las filas que cumplen el filtro, no solo las que se devuelven
    const [totales] = await db.query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN r.estado = 'registrado' THEN 1 ELSE 0 END), 0) AS registrados,
              COALESCE(SUM(CASE WHEN r.estado = 'efectivo' THEN 1 ELSE 0 END), 0) AS efectivos
       FROM referidos r
       ${donde}`,
      parametros
    );

    const [puntos] = await db.query(
      `SELECT COALESCE(SUM(m.puntos), 0) AS puntos_entregados
       FROM movimientos_puntos m
       JOIN referidos r ON r.id = m.referido_id
       ${donde ? `${donde} AND` : 'WHERE'} m.motivo = 'referido_efectivo'`,
      parametros
    );

    const [filas] = await db.query(
      `SELECT r.nombres AS referido_nombres, r.apellidos AS referido_apellidos, r.estado,
              r.creado_en, r.efectivo_en,
              u.nombres AS socio_nombres, u.apellidos AS socio_apellidos, u.codigo_referido
       FROM referidos r
       JOIN usuarios u ON u.id = r.invitado_por
       ${donde}
       ORDER BY r.creado_en DESC, r.id DESC
       LIMIT ${MAX_FILAS}`,
      parametros
    );

    const total = Number(totales[0].total);
    res.json({
      resumen: {
        total,
        registrados: Number(totales[0].registrados),
        efectivos: Number(totales[0].efectivos),
        puntos_entregados: Number(puntos[0].puntos_entregados),
      },
      filas,
      truncado: total > MAX_FILAS,
    });
  } catch (error) {
    errorServidor(res, error);
  }
});

module.exports = router;
