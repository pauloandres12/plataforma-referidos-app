import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { API } from '../api'
import BarraSocio from '../componentes/BarraSocio'
import { tiempoRelativo } from '../tiempo'
import './feed.css'

const TEXTO_TIPO = { noticia: 'NOTICIA', evento: 'EVENTO', capacitacion: 'CAPACITACIÓN', campana: 'CAMPAÑA' }

// Íconos en SVG en línea (sin librerías): un dibujo por tipo de publicación
const ICONOS = {
  noticia: (
    <>
      <path d="M4 4h12a1 1 0 0 1 1 1v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z" />
      <path d="M17 9h3v10a2 2 0 0 1-2 2" />
      <path d="M8 8h5M8 12h5M8 16h3" />
    </>
  ),
  campana: (
    <>
      <path d="M3 10v4a1 1 0 0 0 1 1h3l8 4V5L7 9H4a1 1 0 0 0-1 1z" />
      <path d="M18.5 9a4 4 0 0 1 0 6" />
      <path d="M7 15l1.2 5h2.8l-1-4.3" />
    </>
  ),
  evento: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </>
  ),
  capacitacion: (
    <>
      <path d="M2 9l10-5 10 5-10 5z" />
      <path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" />
      <path d="M22 9v6" />
    </>
  ),
}

function IconoTipo({ tipo }) {
  return (
    <svg
      className="feed-icono"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONOS[tipo]}
    </svg>
  )
}

// Íconos de las filas de fecha y lugar
function IconoFila({ tipo }) {
  return (
    <svg
      className="feed-icono-fila"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {tipo === 'fecha' ? (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 11h18" />
        </>
      ) : (
        <>
          <path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </>
      )}
    </svg>
  )
}

function formatearFechaHora(fecha) {
  return new Date(fecha).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' })
}

function formatearFechaCorta(fecha) {
  return new Date(fecha).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })
}

function InicioSocio() {
  const navigate = useNavigate()
  const location = useLocation()
  const [usuario, setUsuario] = useState(null)
  const [publicaciones, setPublicaciones] = useState([])
  const [carga, setCarga] = useState('cargando') // 'cargando', 'listo' o 'error'
  const [copiadoId, setCopiadoId] = useState(null)

  // Diálogo de inscripción
  const [seleccion, setSeleccion] = useState(null) // la publicación elegida
  const [inscrito, setInscrito] = useState(false) // true cuando el servidor confirmó
  const [enviando, setEnviando] = useState(false)
  const [errorDialogo, setErrorDialogo] = useState(null)

  useEffect(() => {
    fetch(`${API}/auth/yo`, { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error('Sin sesión')
        return res.json()
      })
      .then((json) => {
        if (json.usuario.rol === 'administrador') {
          navigate('/admin')
          return
        }
        setUsuario(json.usuario)
        return fetch(`${API}/publicaciones`, { credentials: 'include' })
          .then((res) => {
            if (!res.ok) throw new Error('No se pudo cargar')
            return res.json()
          })
          .then((datos) => {
            setPublicaciones(datos.publicaciones)
            setCarga('listo')
          })
          .catch(() => setCarga('error'))
      })
      .catch(() => navigate('/login'))
  }, [navigate])

  // Si la URL trae #pub-<id>, baja hasta esa tarjeta y la resalta un momento
  useEffect(() => {
    if (carga !== 'listo' || !location.hash) return
    const tarjeta = document.getElementById(location.hash.slice(1))
    if (!tarjeta) return
    tarjeta.scrollIntoView({ behavior: 'smooth', block: 'start' })
    tarjeta.classList.add('feed-resaltada')
    const temporizador = setTimeout(() => tarjeta.classList.remove('feed-resaltada'), 2000)
    return () => {
      clearTimeout(temporizador)
      tarjeta.classList.remove('feed-resaltada')
    }
  }, [carga, location.hash, location.key])

  // Escape cierra el diálogo (salvo mientras se envía)
  useEffect(() => {
    if (!seleccion) return
    const alPresionar = (e) => {
      if (e.key === 'Escape' && !enviando) cerrarDialogo()
    }
    document.addEventListener('keydown', alPresionar)
    return () => document.removeEventListener('keydown', alPresionar)
  }, [seleccion, enviando])

  function abrirDialogo(p) {
    setSeleccion(p)
    setInscrito(false)
    setErrorDialogo(null)
  }

  function cerrarDialogo() {
    setSeleccion(null)
    setInscrito(false)
    setErrorDialogo(null)
  }

  const confirmarInscripcion = async () => {
    setEnviando(true)
    setErrorDialogo(null)
    try {
      const res = await fetch(`${API}/publicaciones/${seleccion.id}/inscripcion`, {
        method: 'POST',
        credentials: 'include',
      })
      const json = await res.json()
      if (res.ok) {
        setInscrito(true)
        setPublicaciones((lista) => lista.map((p) => (p.id === seleccion.id ? { ...p, inscrito: true } : p)))
      } else {
        setErrorDialogo(json.mensaje || 'No se pudo completar la inscripción.')
      }
    } catch {
      setErrorDialogo('No se pudo conectar con el servidor.')
    } finally {
      setEnviando(false)
    }
  }

  const copiarEnlace = async (id) => {
    const enlace = `${window.location.origin}/invitacion?ref=${usuario.codigo_referido}`
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiadoId(id)
      setTimeout(() => setCopiadoId(null), 2000)
    } catch {
      window.prompt('Copia tu enlace:', enlace)
    }
  }

  if (!usuario) return <p style={{ padding: 32 }}>Cargando...</p>

  // Hasta 3 eventos o capacitaciones que aún no pasan, del más cercano al más lejano
  const proximas = publicaciones
    .filter((p) => (p.tipo === 'evento' || p.tipo === 'capacitacion') && p.fecha_evento && new Date(p.fecha_evento) >= new Date())
    .sort((a, b) => new Date(a.fecha_evento) - new Date(b.fecha_evento))
    .slice(0, 3)

  return (
    <div className="feed-pagina">
      <BarraSocio usuario={usuario} />

      <div className="feed-layout">
        <div className="feed-columna">
          <h1 className="feed-saludo">Hola, {usuario.nombres.split(' ')[0]}</h1>

          {carga === 'cargando' && <p className="feed-mensaje">Cargando publicaciones...</p>}

          {carga === 'error' && (
            <p className="feed-mensaje error" role="alert">
              No se pudo cargar el inicio. Intenta de nuevo.
            </p>
          )}

          {carga === 'listo' && publicaciones.length === 0 && (
            <p className="feed-mensaje">Aún no hay publicaciones. Vuelve pronto.</p>
          )}

          {carga === 'listo' &&
            publicaciones.map((p, i) => (
              <article
                key={p.id}
                id={`pub-${p.id}`}
                className={`feed-tarjeta ${p.tipo}${i === 0 ? ' destacada' : ''}`}
              >
                <div className="feed-banda">
                  <IconoTipo tipo={p.tipo} />
                  <div className="feed-banda-texto">
                    <strong>{TEXTO_TIPO[p.tipo]}</strong>
                    <small>{tiempoRelativo(p.creado_en)}</small>
                  </div>
                  {i === 0 && <span className="feed-nuevo">Nuevo</span>}
                </div>

                <div className="feed-cuerpo">
                  <h2>{p.titulo}</h2>
                  <p className="feed-contenido">{p.contenido}</p>

                  {(p.fecha_evento || p.lugar) && (
                    <ul className="feed-filas">
                      {p.fecha_evento && (
                        <li>
                          <IconoFila tipo="fecha" />
                          <span>{formatearFechaHora(p.fecha_evento)}</span>
                        </li>
                      )}
                      {p.lugar && (
                        <li>
                          <IconoFila tipo="lugar" />
                          <span>{p.lugar}</span>
                        </li>
                      )}
                    </ul>
                  )}
                  {p.enlace_externo && (
                    <p className="feed-dato">
                      <a href={p.enlace_externo} target="_blank" rel="noopener noreferrer">
                        Más información
                      </a>
                    </p>
                  )}

                  {(p.permite_inscripcion || p.tipo === 'campana') && (
                    <div className="feed-acciones">
                      {p.permite_inscripcion &&
                        (p.inscrito ? (
                          <span className="feed-inscrito">Ya estás inscrito</span>
                        ) : (
                          <button type="button" className="feed-boton azul" onClick={() => abrirDialogo(p)}>
                            Inscribirme
                          </button>
                        ))}
                      {p.tipo === 'campana' && (
                        <button type="button" className="feed-boton azul" onClick={() => copiarEnlace(p.id)}>
                          {copiadoId === p.id ? '¡Copiado!' : 'Copiar mi enlace'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
        </div>

        <aside className="feed-lateral">
          <section className="feed-lateral-tarjeta">
            <h2>Tu resumen</h2>
            <div className="feed-cifras">
              <div>
                <strong>{usuario.puntos}</strong>
                <small>Puntos</small>
              </div>
              <div>
                <strong>{usuario.invitados}</strong>
                <small>Invitados</small>
              </div>
              <div>
                <strong>{usuario.invitados_activos}</strong>
                <small>Efectivos</small>
              </div>
            </div>
            <button type="button" className="feed-boton azul feed-completo" onClick={() => copiarEnlace('lateral')}>
              {copiadoId === 'lateral' ? '¡Copiado!' : 'Copiar mi enlace'}
            </button>
          </section>

          <section className="feed-lateral-tarjeta">
            <h2>Próximas actividades</h2>
            {proximas.length === 0 ? (
              <p className="feed-lateral-vacio">No hay actividades próximas.</p>
            ) : (
              <ul className="feed-proximas">
                {proximas.map((p) => (
                  <li key={p.id}>
                    <a href={`#pub-${p.id}`}>
                      <strong>{p.titulo}</strong>
                      <small>{formatearFechaCorta(p.fecha_evento)}</small>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {seleccion && (
        <div className="feed-fondo">
          <div className="feed-dialogo" role="dialog" aria-modal="true" aria-labelledby="feed-dialogo-titulo">
            <h2 id="feed-dialogo-titulo">{seleccion.titulo}</h2>
            {seleccion.fecha_evento && <p className="feed-dato">Fecha: {formatearFechaHora(seleccion.fecha_evento)}</p>}
            {seleccion.lugar && <p className="feed-dato">Lugar: {seleccion.lugar}</p>}

            {inscrito ? (
              <>
                <p className="feed-ok" role="status">
                  ¡Quedaste inscrito!
                </p>
                <div className="feed-dialogo-botones">
                  <button type="button" className="feed-boton azul" onClick={cerrarDialogo} autoFocus>
                    Listo
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>¿Confirmas tu inscripción?</p>
                {errorDialogo && (
                  <p className="feed-error" role="alert">
                    {errorDialogo}
                  </p>
                )}
                <div className="feed-dialogo-botones">
                  <button type="button" className="feed-boton gris" onClick={cerrarDialogo} disabled={enviando}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="feed-boton azul"
                    onClick={confirmarInscripcion}
                    disabled={enviando}
                    autoFocus
                  >
                    {enviando ? 'Enviando...' : 'Confirmar'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default InicioSocio
