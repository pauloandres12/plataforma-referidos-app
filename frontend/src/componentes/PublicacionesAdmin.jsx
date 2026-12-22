import { useCallback, useEffect, useState } from 'react'
import { API } from '../api'
import './publicacionesadmin.css'

const TIPOS = [
  { id: 'noticia', texto: 'Noticia' },
  { id: 'evento', texto: 'Evento' },
  { id: 'capacitacion', texto: 'Capacitación' },
  { id: 'campana', texto: 'Campaña' },
]
const TEXTO_TIPO = Object.fromEntries(TIPOS.map((t) => [t.id, t.texto]))

const FORMULARIO_VACIO = {
  tipo: 'noticia',
  titulo: '',
  contenido: '',
  fecha_evento: '',
  lugar: '',
  enlace_externo: '',
  permite_inscripcion: false,
  notificar: false,
}

function formatearFecha(fecha) {
  return new Date(fecha).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' })
}

// Mismos criterios que el servidor. Devuelve un objeto { campo: mensaje }
function validar(f) {
  const errores = {}
  const titulo = f.titulo.trim()
  const contenido = f.contenido.trim()
  const conFecha = f.tipo === 'evento' || f.tipo === 'capacitacion'

  if (!titulo) errores.titulo = 'Este campo es obligatorio'
  else if (titulo.length < 3 || titulo.length > 150) errores.titulo = 'El título debe tener entre 3 y 150 caracteres.'

  if (!contenido) errores.contenido = 'Este campo es obligatorio'
  else if (contenido.length > 2000) errores.contenido = 'El contenido puede tener máximo 2000 caracteres.'

  if (conFecha && f.fecha_evento && Number.isNaN(new Date(f.fecha_evento).getTime())) {
    errores.fecha_evento = 'La fecha no es válida.'
  }
  if (conFecha && f.lugar.length > 150) errores.lugar = 'El lugar puede tener máximo 150 caracteres.'

  const enlace = f.enlace_externo.trim()
  if (enlace && (!/^https?:\/\//.test(enlace) || enlace.length > 255)) {
    errores.enlace_externo = 'El enlace debe empezar con http:// o https:// y tener máximo 255 caracteres.'
  }
  return errores
}

function PublicacionesAdmin() {
  const [form, setForm] = useState(FORMULARIO_VACIO)
  const [errores, setErrores] = useState({})
  const [aviso, setAviso] = useState(null) // { ok, texto } del formulario
  const [enviando, setEnviando] = useState(false)

  const [publicaciones, setPublicaciones] = useState([])
  const [carga, setCarga] = useState('cargando') // 'cargando', 'listo' o 'error'
  const [avisoLista, setAvisoLista] = useState(null)

  const cargar = useCallback(async () => {
    try {
      const res = await fetch(`${API}/publicaciones/admin`, { credentials: 'include' })
      if (!res.ok) throw new Error('No se pudo cargar')
      const json = await res.json()
      setPublicaciones(json.publicaciones)
      setCarga('listo')
    } catch {
      setCarga('error')
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  // Al editar un campo se quita su error (y el de fecha y lugar si cambia el tipo) y el aviso del formulario
  const cambiar = (campo, valor) => {
    setForm((anterior) => ({ ...anterior, [campo]: valor }))
    setErrores((anteriores) => {
      const resto = { ...anteriores }
      delete resto[campo]
      if (campo === 'tipo') {
        delete resto.fecha_evento
        delete resto.lugar
      }
      return resto
    })
    setAviso(null)
  }

  const enviar = async (e) => {
    e.preventDefault()
    setAviso(null)
    const nuevos = validar(form)
    setErrores(nuevos)
    if (Object.keys(nuevos).length > 0) return

    const conFecha = form.tipo === 'evento' || form.tipo === 'capacitacion'
    const datos = {
      tipo: form.tipo,
      titulo: form.titulo.trim(),
      contenido: form.contenido.trim(),
      permite_inscripcion: form.permite_inscripcion,
      notificar: form.notificar,
    }
    if (conFecha && form.fecha_evento) datos.fecha_evento = form.fecha_evento
    if (conFecha && form.lugar.trim()) datos.lugar = form.lugar.trim()
    if (form.enlace_externo.trim()) datos.enlace_externo = form.enlace_externo.trim()

    setEnviando(true)
    try {
      const res = await fetch(`${API}/publicaciones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(datos),
      })
      const json = await res.json()
      if (res.status === 201) {
        setAviso({ ok: true, texto: 'Publicación creada.' })
        setForm(FORMULARIO_VACIO)
        cargar()
      } else {
        setAviso({ ok: false, texto: json.mensaje || 'No se pudo crear la publicación.' })
      }
    } catch {
      setAviso({ ok: false, texto: 'No se pudo conectar con el servidor.' })
    } finally {
      setEnviando(false)
    }
  }

  const cambiarPublicada = async (p) => {
    setAvisoLista(null)
    try {
      const res = await fetch(`${API}/publicaciones/${p.id}/publicada`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ publicada: !p.publicada }),
      })
      if (!res.ok) {
        const json = await res.json()
        setAvisoLista(json.mensaje || 'No se pudo actualizar.')
        return
      }
      cargar()
    } catch {
      setAvisoLista('No se pudo conectar con el servidor.')
    }
  }

  const conFecha = form.tipo === 'evento' || form.tipo === 'capacitacion'

  return (
    <div className="pub-seccion">
      <h1>Publicaciones</h1>
      <p className="pub-sub">Crea noticias, eventos, capacitaciones y campañas para los socios.</p>

      <form className="pub-tarjeta" onSubmit={enviar} noValidate>
        <h2>Nueva publicación</h2>

        <div className="pub-campo">
          <label htmlFor="pub-tipo">Tipo</label>
          <select id="pub-tipo" value={form.tipo} onChange={(e) => cambiar('tipo', e.target.value)}>
            {TIPOS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.texto}
              </option>
            ))}
          </select>
        </div>

        <div className="pub-campo">
          <label htmlFor="pub-titulo">Título</label>
          <input
            id="pub-titulo"
            type="text"
            maxLength={150}
            value={form.titulo}
            onChange={(e) => cambiar('titulo', e.target.value)}
            aria-invalid={Boolean(errores.titulo)}
          />
          {errores.titulo && <span className="pub-error">{errores.titulo}</span>}
        </div>

        <div className="pub-campo">
          <label htmlFor="pub-contenido">Contenido</label>
          <textarea
            id="pub-contenido"
            rows={5}
            maxLength={2000}
            value={form.contenido}
            onChange={(e) => cambiar('contenido', e.target.value)}
            aria-invalid={Boolean(errores.contenido)}
          />
          <span className="pub-contador">{form.contenido.length} / 2000</span>
          {errores.contenido && <span className="pub-error">{errores.contenido}</span>}
        </div>

        {conFecha && (
          <>
            <div className="pub-campo">
              <label htmlFor="pub-fecha">Fecha y hora (opcional)</label>
              <input
                id="pub-fecha"
                type="datetime-local"
                value={form.fecha_evento}
                onChange={(e) => cambiar('fecha_evento', e.target.value)}
                aria-invalid={Boolean(errores.fecha_evento)}
              />
              {errores.fecha_evento && <span className="pub-error">{errores.fecha_evento}</span>}
            </div>

            <div className="pub-campo">
              <label htmlFor="pub-lugar">Lugar (opcional)</label>
              <input
                id="pub-lugar"
                type="text"
                maxLength={150}
                value={form.lugar}
                onChange={(e) => cambiar('lugar', e.target.value)}
                aria-invalid={Boolean(errores.lugar)}
              />
              {errores.lugar && <span className="pub-error">{errores.lugar}</span>}
            </div>
          </>
        )}

        <div className="pub-campo">
          <label htmlFor="pub-enlace">Enlace externo (opcional)</label>
          <input
            id="pub-enlace"
            type="text"
            maxLength={255}
            placeholder="https://"
            value={form.enlace_externo}
            onChange={(e) => cambiar('enlace_externo', e.target.value)}
            aria-invalid={Boolean(errores.enlace_externo)}
          />
          {errores.enlace_externo && <span className="pub-error">{errores.enlace_externo}</span>}
        </div>

        <label className="pub-casilla">
          <input
            type="checkbox"
            checked={form.permite_inscripcion}
            onChange={(e) => cambiar('permite_inscripcion', e.target.checked)}
          />
          Permitir que los socios se inscriban
        </label>

        <label className="pub-casilla">
          <input
            type="checkbox"
            checked={form.notificar}
            onChange={(e) => cambiar('notificar', e.target.checked)}
          />
          Avisar a los socios con una notificación
        </label>

        {aviso && (
          <div className={`pub-aviso${aviso.ok ? '' : ' error'}`} role={aviso.ok ? 'status' : 'alert'}>
            {aviso.texto}
          </div>
        )}

        <button type="submit" className="pub-boton" disabled={enviando}>
          {enviando ? 'Publicando...' : 'Publicar'}
        </button>
      </form>

      <h2 className="pub-titulo-lista">Publicaciones</h2>

      {avisoLista && (
        <div className="pub-aviso error" role="alert">
          {avisoLista}
        </div>
      )}

      {carga === 'cargando' && <p className="pub-mensaje">Cargando publicaciones...</p>}
      {carga === 'error' && (
        <p className="pub-mensaje error" role="alert">
          No se pudo cargar la lista. Intenta de nuevo.
        </p>
      )}
      {carga === 'listo' && publicaciones.length === 0 && (
        <p className="pub-mensaje">Aún no hay publicaciones. Crea la primera arriba.</p>
      )}

      {carga === 'listo' && publicaciones.length > 0 && (
        <ul className="pub-lista">
          {publicaciones.map((p) => (
            <li key={p.id} className="pub-item">
              <div className="pub-item-cabecera">
                <span className={`pub-tipo ${p.tipo}`}>{TEXTO_TIPO[p.tipo]}</span>
                <span className={`pub-estado ${p.publicada ? 'publicada' : 'oculta'}`}>
                  {p.publicada ? 'Publicada' : 'Oculta'}
                </span>
              </div>
              <h3>{p.titulo}</h3>
              <small>Creada el {formatearFecha(p.creado_en)}</small>
              {p.fecha_evento && <small>Fecha del evento: {formatearFecha(p.fecha_evento)}</small>}
              {p.lugar && <small>Lugar: {p.lugar}</small>}
              {p.enlace_externo && (
                <small>
                  Enlace:{' '}
                  <a href={p.enlace_externo} target="_blank" rel="noopener noreferrer">
                    {p.enlace_externo}
                  </a>
                </small>
              )}
              {p.permite_inscripcion && (
                <small>
                  {p.inscritos} {p.inscritos === 1 ? 'inscrito' : 'inscritos'}
                </small>
              )}
              <button type="button" className="pub-alternar" onClick={() => cambiarPublicada(p)}>
                {p.publicada ? 'Ocultar' : 'Publicar'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default PublicacionesAdmin
