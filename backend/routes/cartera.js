const express = require('express');
const db = require('../db');
const { verificarToken, soloRol } = require('../middleware/auth');

const router = express.Router();

const PUNTOS_REFERIDO_EFECTIVO = 200; // provisional, a confirmar con la Cooperativa
const MAX_LINEAS = 50000;
const TAMANO_LOTE = 500;
const MAX_ACTUALIZADOS_EN_RESPUESTA = 50;

router.use(verificarToken, soloRol('administrador'));

function errorServidor(res, error) {
  console.error(error.code);
  res.status(500).json({ mensaje: 'Error del servidor.' });
}

// Minúsculas, sin tildes, sin espacios ni comillas
function normalizarEncabezado(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s"']/g, '');
}

// Elige el separador que más aparece en la primera línea
function detectarSeparador(linea) {
  const candidatos = [',', ';', '\t'];
  let mejor = ',';
  let mayor = 0;
  for (const separador of candidatos) {
    const cantidad = linea.split(separador).length - 1;
    if (cantidad > mayor) {
      mayor = cantidad;
      mejor = separador;
    }
  }
  return mejor;
}

// Cargar el anexo de cartera: las cédulas que coinciden pasan de 'registrado' a 'efectivo'.
// El archivo no se guarda y las cédulas no se escriben en logs ni se devuelven.
router.post('/importar', async (req, res) => {
  const { contenido } = req.body;
  if (typeof contenido !== 'string' || contenido.trim() === '') {
    return res.status(400).json({ mensaje: 'Falta el contenido del archivo.' });
  }

  const lineas = contenido
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((linea) => linea.trim() !== '');
  if (lineas.length > MAX_LINEAS) {
    return res.status(400).json({ mensaje: 'El archivo es demasiado grande.' });
  }

  const separador = detectarSeparador(lineas[0]);
  const encabezados = lineas[0].split(separador).map(normalizarEncabezado);
  let columna = encabezados.indexOf('cedula');
  if (columna === -1) columna = encabezados.indexOf('identificacion');
  if (columna === -1) {
    return res.status(400).json({ mensaje: "El archivo debe tener una columna 'cedula'." });
  }

  // Solo se conservan cédulas de 10 dígitos, sin repetir
  const cedulas = new Set();
  for (const linea of lineas.slice(1)) {
    let valor = (linea.split(separador)[columna] || '').replace(/[\s"']/g, '');
    // Excel quita el cero inicial de las cédulas de las provincias 01 a 09 (quedan de 9 dígitos)
    if (/^\d{9}$/.test(valor)) valor = '0' + valor;
    if (/^\d{10}$/.test(valor)) cedulas.add(valor);
  }
  if (cedulas.size === 0) {
    return res.status(400).json({ mensaje: 'El archivo no tiene cédulas válidas.' });
  }
  const lista = [...cedulas];

  let conexion;
  try {
    conexion = await db.getConnection();
    await conexion.beginTransaction();

    const actualizados = [];
    let totalActualizados = 0;

    for (let i = 0; i < lista.length; i += TAMANO_LOTE) {
      const lote = lista.slice(i, i + TAMANO_LOTE);
      const [referidos] = await conexion.query(
        `SELECT id, nombres, apellidos, invitado_por FROM referidos
         WHERE estado = 'registrado' AND cedula IN (?)`,
        [lote]
      );

      for (const r of referidos) {
        // Solo si este UPDATE lo cambió se pagan los puntos (así nunca se paga dos veces)
        const [cambio] = await conexion.query(
          `UPDATE referidos SET estado = 'efectivo', efectivo_en = NOW()
           WHERE id = ? AND estado = 'registrado'`,
          [r.id]
        );
        if (cambio.affectedRows !== 1) continue;

        await conexion.query(
          `INSERT INTO movimientos_puntos (usuario_id, puntos, motivo, referido_id)
           VALUES (?, ?, 'referido_efectivo', ?)`,
          [r.invitado_por, PUNTOS_REFERIDO_EFECTIVO, r.id]
        );

        const mensaje = `Ganaste ${PUNTOS_REFERIDO_EFECTIVO} puntos porque ${r.nombres} ${r.apellidos} se hizo efectivo.`.slice(0, 255);
        await conexion.query(
          `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, referido_id)
           VALUES (?, 'referido_efectivo', '¡Ganaste puntos!', ?, ?)`,
          [r.invitado_por, mensaje, r.id]
        );

        totalActualizados += 1;
        if (actualizados.length < MAX_ACTUALIZADOS_EN_RESPUESTA) {
          actualizados.push({ nombres: r.nombres, apellidos: r.apellidos, puntos: PUNTOS_REFERIDO_EFECTIVO });
        }
      }
    }

    await conexion.commit();
    res.json({
      mensaje: 'Archivo procesado.',
      resumen: {
        filas_leidas: lineas.length - 1,
        cedulas_validas: lista.length,
        referidos_actualizados: totalActualizados,
        sin_coincidencia: lista.length - totalActualizados,
      },
      actualizados,
    });
  } catch (error) {
    if (conexion) await conexion.rollback().catch(() => {});
    errorServidor(res, error);
  } finally {
    if (conexion) conexion.release();
  }
});

module.exports = router;
