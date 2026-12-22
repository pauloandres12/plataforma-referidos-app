const express = require('express');
const db = require('../db');
const { verificarToken, soloRol } = require('../middleware/auth');

const router = express.Router();

const TIPOS = ['noticia', 'evento', 'capacitacion', 'campana'];

// Mensaje de la notificación según el tipo de publicación
const MENSAJE_NOTIFICACION = {
  noticia: 'Nueva noticia de la Cooperativa',
  evento: 'Nuevo evento de la Cooperativa',
  capacitacion: 'Nueva capacitación de la Cooperativa',
  campana: 'Nueva campaña de la Cooperativa',
};

router.use(verificarToken);

function errorServidor(res, error) {
  console.error(error.code);
  res.status(500).json({ mensaje: 'Error del servidor.' });
}

// Un campo opcional "no viene" si es undefined, null o texto vacío
function noViene(valor) {
  return valor === undefined || valor === null || valor === '';
}

// Valida el id de la ruta: entero positivo
function validarId(req, res, next) {
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res.status(400).json({ mensaje: 'El id no es válido.' });
  }
  next();
}

// Publicaciones visibles para cualquier usuario con sesión
router.get('/', async (req, res) => {
  try {
    const [filas] = await db.query(
      `SELECT p.id, p.tipo, p.titulo, p.contenido, p.fecha_evento, p.lugar,
              p.permite_inscripcion, p.enlace_externo, p.creado_en,
              EXISTS (SELECT 1 FROM inscripciones i
                      WHERE i.publicacion_id = p.id AND i.usuario_id = ?) AS inscrito
       FROM publicaciones p
       WHERE p.publicada = TRUE
       ORDER BY p.creado_en DESC
       LIMIT 50`,
      [req.usuario.id]
    );
    const publicaciones = filas.map((f) => ({
      ...f,
      permite_inscripcion: Boolean(f.permite_inscripcion),
      inscrito: Boolean(f.inscrito),
    }));
    res.json({ publicaciones });
  } catch (error) {
    errorServidor(res, error);
  }
});

// Todas las publicaciones con la cantidad de inscritos (solo administrador)
router.get('/admin', soloRol('administrador'), async (req, res) => {
  try {
    const [filas] = await db.query(
      `SELECT p.id, p.tipo, p.titulo, p.contenido, p.fecha_evento, p.lugar,
              p.permite_inscripcion, p.enlace_externo, p.publicada, p.creado_en,
              (SELECT COUNT(*) FROM inscripciones i WHERE i.publicacion_id = p.id) AS inscritos
       FROM publicaciones p
       ORDER BY p.creado_en DESC`
    );
    const publicaciones = filas.map((f) => ({
      ...f,
      permite_inscripcion: Boolean(f.permite_inscripcion),
      publicada: Boolean(f.publicada),
      inscritos: Number(f.inscritos),
    }));
    res.json({ publicaciones });
  } catch (error) {
    errorServidor(res, error);
  }
});

// Crear una publicación y, si se pide, avisar a los socios activos (solo administrador)
router.post('/', soloRol('administrador'), async (req, res) => {
  const { tipo, fecha_evento, lugar, permite_inscripcion, enlace_externo, notificar } = req.body;
  const titulo = typeof req.body.titulo === 'string' ? req.body.titulo.trim() : req.body.titulo;
  const contenido = typeof req.body.contenido === 'string' ? req.body.contenido.trim() : req.body.contenido;

  if (!TIPOS.includes(tipo)) {
    return res.status(400).json({ mensaje: 'El tipo debe ser noticia, evento, capacitacion o campana.' });
  }
  if (typeof titulo !== 'string' || titulo.length < 3 || titulo.length > 150) {
    return res.status(400).json({ mensaje: 'El título debe tener entre 3 y 150 caracteres.' });
  }
  if (typeof contenido !== 'string' || contenido.length < 1 || contenido.length > 2000) {
    return res.status(400).json({ mensaje: 'El contenido debe tener entre 1 y 2000 caracteres.' });
  }

  // La fecha llega como AAAA-MM-DD o AAAA-MM-DDTHH:MM; se guarda como DATETIME
  let fecha = null;
  if (!noViene(fecha_evento)) {
    const formato = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2}))?)?$/.exec(String(fecha_evento));
    const texto = formato ? `${formato[1]} ${formato[2] || '00:00'}:${formato[3] || '00'}` : null;
    if (!texto || Number.isNaN(new Date(texto.replace(' ', 'T')).getTime())) {
      return res.status(400).json({ mensaje: 'La fecha del evento no es válida.' });
    }
    fecha = texto;
  }

  if (!noViene(lugar) && (typeof lugar !== 'string' || lugar.length > 150)) {
    return res.status(400).json({ mensaje: 'El lugar puede tener máximo 150 caracteres.' });
  }
  if (!noViene(enlace_externo)) {
    if (
      typeof enlace_externo !== 'string' ||
      !/^https?:\/\//.test(enlace_externo) ||
      enlace_externo.length > 255
    ) {
      return res.status(400).json({
        mensaje: 'El enlace debe empezar con http:// o https:// y tener máximo 255 caracteres.',
      });
    }
  }
  if (permite_inscripcion !== undefined && typeof permite_inscripcion !== 'boolean') {
    return res.status(400).json({ mensaje: 'permite_inscripcion debe ser verdadero o falso.' });
  }
  if (notificar !== undefined && typeof notificar !== 'boolean') {
    return res.status(400).json({ mensaje: 'notificar debe ser verdadero o falso.' });
  }

  let conexion;
  try {
    conexion = await db.getConnection();
    await conexion.beginTransaction();

    const [resultado] = await conexion.query(
      `INSERT INTO publicaciones
         (tipo, titulo, contenido, fecha_evento, lugar, permite_inscripcion, enlace_externo, creado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tipo,
        titulo,
        contenido,
        fecha,
        noViene(lugar) ? null : lugar,
        permite_inscripcion === true,
        noViene(enlace_externo) ? null : enlace_externo,
        req.usuario.id,
      ]
    );

    if (notificar === true) {
      await conexion.query(
        `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, publicacion_id)
         SELECT id, 'publicacion', ?, ?, ?
         FROM usuarios WHERE rol = 'socio' AND estado = 'activa'`,
        [titulo, MENSAJE_NOTIFICACION[tipo], resultado.insertId]
      );
    }

    await conexion.commit();
    res.status(201).json({ mensaje: 'Publicación creada.', id: resultado.insertId });
  } catch (error) {
    if (conexion) await conexion.rollback().catch(() => {});
    errorServidor(res, error);
  } finally {
    if (conexion) conexion.release();
  }
});

// Publicar u ocultar una publicación (solo administrador)
router.patch('/:id/publicada', soloRol('administrador'), validarId, async (req, res) => {
  const { publicada } = req.body;
  if (typeof publicada !== 'boolean') {
    return res.status(400).json({ mensaje: 'publicada debe ser verdadero o falso.' });
  }
  try {
    // affectedRows cuenta las filas encontradas, aunque el valor no cambie
    const [resultado] = await db.query('UPDATE publicaciones SET publicada = ? WHERE id = ?', [
      publicada,
      req.params.id,
    ]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Publicación no encontrada.' });
    }
    res.json({ mensaje: 'Publicación actualizada.' });
  } catch (error) {
    errorServidor(res, error);
  }
});

// Inscribirse a una publicación (solo socio)
router.post('/:id/inscripcion', soloRol('socio'), validarId, async (req, res) => {
  try {
    const [filas] = await db.query(
      'SELECT permite_inscripcion FROM publicaciones WHERE id = ? AND publicada = TRUE',
      [req.params.id]
    );
    if (filas.length === 0) {
      return res.status(404).json({ mensaje: 'Publicación no disponible.' });
    }
    if (!filas[0].permite_inscripcion) {
      return res.status(400).json({ mensaje: 'Esta publicación no admite inscripción.' });
    }
    try {
      await db.query('INSERT INTO inscripciones (publicacion_id, usuario_id) VALUES (?, ?)', [
        req.params.id,
        req.usuario.id,
      ]);
    } catch (error) {
      // Si ya estaba inscrito, se responde igual que la primera vez
      if (error.code !== 'ER_DUP_ENTRY') throw error;
    }
    res.json({ mensaje: 'Quedaste inscrito.', inscrito: true });
  } catch (error) {
    errorServidor(res, error);
  }
});

module.exports = router;
