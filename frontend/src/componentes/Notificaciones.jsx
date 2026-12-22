import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { API } from '../api'
import { tiempoRelativo } from '../tiempo'
import './notificaciones.css'

// Íconos en SVG en línea: megáfono para publicaciones y estrella para referidos efectivos
function Icono({ tipo }) {
  return (
    <svg
      className="notif-icono"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {tipo === 'referido_efectivo' ? (
        <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
      ) : (
        <>
          <path d="M3 10v4a1 1 0 0 0 1 1h3l8 4V5L7 9H4a1 1 0 0 0-1 1z" />
          <path d="M18.5 9a4 4 0 0 1 0 6" />
          <path d="M7 15l1.2 5h2.8l-1-4.3" />
        </>
      )}
    </svg>
  )
}

function Notificaciones() {
  const navigate = useNavigate()
  const location = useLocation()
  const contenedor = useRef(null)
  const [abierto, setAbierto] = useState(false)
  const [topCelular, setTopCelular] = useState(64)
  const [notificaciones, setNotificaciones] = useState([])
  const [noLeidas, setNoLeidas] = useState(0)
  const [error, setError] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const res = await fetch(`${API}/notificaciones`, { credentials: 'include' })
      if (!res.ok) throw new Error('No se pudo cargar')
      const json = await res.json()
      setNotificaciones(json.notificaciones)
      setNoLeidas(json.no_leidas)
      setError(false)
    } catch {
      setError(true)
      setNoLeidas(0)
    }
  }, [])

  // Al montar y cada 60 segundos
  useEffect(() => {
    cargar()
    const intervalo = setInterval(cargar, 60000)
    return () => clearInterval(intervalo)
  }, [cargar])

  // Se cierra al navegar
  useEffect(() => {
    setAbierto(false)
  }, [location.pathname, location.hash])

  // Se cierra con Escape y con clic fuera del panel
  useEffect(() => {
    if (!abierto) return
    const alPresionar = (e) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    const alHacerClic = (e) => {
      if (contenedor.current && !contenedor.current.contains(e.target)) setAbierto(false)
    }
    document.addEventListener('keydown', alPresionar)
    document.addEventListener('mousedown', alHacerClic)
    return () => {
      document.removeEventListener('keydown', alPresionar)
      document.removeEventListener('mousedown', alHacerClic)
    }
  }, [abierto])

  const alternar = () => {
    if (!abierto) {
      // En celular el panel va justo debajo de la barra
      const barra = contenedor.current.closest('header')
      if (barra) setTopCelular(Math.round(barra.getBoundingClientRect().bottom) + 4)
      cargar()
    }
    setAbierto(!abierto)
  }

  const marcarTodas = async () => {
    try {
      const res = await fetch(`${API}/notificaciones/leer-todas`, { method: 'PATCH', credentials: 'include' })
      if (!res.ok) throw new Error('No se pudo marcar')
      setNotificaciones((lista) => lista.map((n) => ({ ...n, leida: true })))
      setNoLeidas(0)
    } catch {
      cargar()
    }
  }

  const abrirNotificacion = async (n) => {
    if (!n.leida) {
      setNotificaciones((lista) => lista.map((x) => (x.id === n.id ? { ...x, leida: true } : x)))
      setNoLeidas((cantidad) => Math.max(0, cantidad - 1))
      fetch(`${API}/notificaciones/${n.id}/leida`, { method: 'PATCH', credentials: 'include' })
        .then((res) => {
          if (!res.ok) throw new Error('No se pudo marcar')
        })
        .catch(() => cargar())
    }
    setAbierto(false)
    if (n.tipo === 'publicacion' && n.publicacion_id) navigate(`/inicio#pub-${n.publicacion_id}`)
    else if (n.tipo === 'referido_efectivo') navigate('/perfil')
  }

  return (
    <div className="notif-contenedor" ref={contenedor}>
      <button
        type="button"
        className="notif-boton"
        aria-label={`Notificaciones, ${noLeidas} sin leer`}
        aria-expanded={abierto}
        aria-haspopup="dialog"
        onClick={alternar}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {noLeidas > 0 && <span className="notif-globo">{noLeidas > 9 ? '9+' : noLeidas}</span>}
      </button>

      {abierto && (
        <div className="notif-panel" role="dialog" aria-label="Notificaciones" style={{ '--notif-top': `${topCelular}px` }}>
          <div className="notif-encabezado">
            <strong>Notificaciones</strong>
            {noLeidas > 0 && (
              <button type="button" className="notif-todas" onClick={marcarTodas}>
                Marcar todas como leídas
              </button>
            )}
          </div>

          {error ? (
            <p className="notif-vacio">No se pudieron cargar las notificaciones.</p>
          ) : notificaciones.length === 0 ? (
            <p className="notif-vacio">No tienes notificaciones.</p>
          ) : (
            <ul className="notif-lista">
              {notificaciones.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`notif-item${n.leida ? '' : ' no-leida'}`}
                    onClick={() => abrirNotificacion(n)}
                  >
                    <span className="notif-circulo">
                      <Icono tipo={n.tipo} />
                    </span>
                    <span className="notif-texto">
                      <strong>{n.titulo}</strong>
                      <span>{n.mensaje}</span>
                      <small>{tiempoRelativo(n.creada_en)}</small>
                    </span>
                    {!n.leida && <span className="notif-punto" aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

export default Notificaciones
