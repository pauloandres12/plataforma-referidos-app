import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API } from '../api'
import './inicio.css'
import './referido.css'
import logoIcono from '../assets/login/logo-icono.svg'

const SECCIONES_BLOQUEADAS = ['Mis Referidos', 'Puntos y Recompensas', 'Aprende', 'Comunidad']

const ESTADISTICAS = ['Puntos acumulados', 'Nivel de socio', 'Personas invitadas', 'Insignias ganadas']

const TARJETAS = ['Próximo taller', 'Reto de la semana', 'Juego financiero']

const BENEFICIOS = [
  'Gana puntos y recompensas por cada persona que recomiendes',
  'Participa en retos, juegos y talleres de educación financiera',
  'Forma parte de la comunidad de socios',
]

function Candado() {
  return (
    <svg className="ref-candado" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

// Ventana modal reutilizable: se cierra con Escape y con clic fuera
function Modal({ titulo, texto, botones, onCerrar }) {
  useEffect(() => {
    const alPresionar = (e) => {
      if (e.key === 'Escape') onCerrar()
    }
    document.addEventListener('keydown', alPresionar)
    return () => document.removeEventListener('keydown', alPresionar)
  }, [onCerrar])

  return (
    <div className="ref-fondo" onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="ref-modal" role="dialog" aria-modal="true" aria-labelledby="ref-modal-titulo">
        <h2 id="ref-modal-titulo">{titulo}</h2>
        <p>{texto}</p>
        <div className="ref-modal-botones">
          {botones.map((b) => (
            <button key={b.texto} className={`ref-boton ${b.tipo}`} onClick={b.accion} autoFocus={b.tipo === 'primario'}>
              {b.texto}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function InicioReferido() {
  const navigate = useNavigate()
  const [usuario, setUsuario] = useState(null)
  const [modal, setModal] = useState(null) // null, 'candado' o 'pronto'

  useEffect(() => {
    fetch(`${API}/auth/yo`, { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error('Sin sesión')
        return res.json()
      })
      .then((json) => {
        if (json.usuario.rol === 'administrador') navigate('/admin')
        else if (json.usuario.rol === 'socio') navigate('/inicio')
        else setUsuario(json.usuario)
      })
      .catch(() => navigate('/login'))
  }, [navigate])

  const cerrarSesion = async () => {
    await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' })
    navigate('/login')
  }

  if (!usuario) return <p style={{ padding: 32 }}>Cargando...</p>

  const iniciales = `${usuario.nombres[0] || ''}${usuario.apellidos[0] || ''}`.toUpperCase()
  const cerrarModal = () => setModal(null)

  return (
    <div className="ini-pagina ref-pagina">
      <header className="ini-header">
        <div className="ini-marca">
          <div className="ini-logo">
            <img src={logoIcono} alt="" />
          </div>
          <div>
            <div className="ini-marca-nombre">
              Coopera <span>++</span>
            </div>
            <div className="ini-marca-sub">PADRE JULIÁN LORENTE</div>
          </div>
        </div>

        <div className="ini-menu">
          <span className="activo">Inicio</span>
          {SECCIONES_BLOQUEADAS.map((nombre) => (
            <button key={nombre} className="ref-menu-bloqueado" aria-disabled="true" onClick={() => setModal('candado')}>
              <Candado />
              {nombre}
              <span className="ref-oculto">(bloqueado, solo para socios)</span>
            </button>
          ))}
        </div>

        <div className="ini-derecha">
          <span className="ini-estado-pill referido">REFERIDO</span>
          <div className="ini-avatar">{iniciales}</div>
          <div className="ini-usuario">
            {usuario.nombres} {usuario.apellidos[0]}.
          </div>
          <button className="ini-salir" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <div className="ini-contenido">
        <div className="ini-saludo">
          <h1>Hola, {usuario.nombres} 👋</h1>
          <p>Panel de referido · {usuario.correo}</p>
        </div>

        <div className="ini-banner ref-banner">
          <span className="ini-chip">TU SIGUIENTE PASO</span>
          <h2>Estás a un paso de ser socio</h2>
          <p>Hazte socio de la Cooperativa y desbloquea todos los beneficios de Coopera ++.</p>
          <ul className="ref-beneficios">
            {BENEFICIOS.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <button className="ref-boton-amarillo" onClick={() => setModal('pronto')}>
            Quiero ser socio
          </button>
        </div>

        <div className="ini-kpis ref-kpis">
          {ESTADISTICAS.map((nombre) => (
            <button
              key={nombre}
              type="button"
              className="ini-kpi ref-bloqueada"
              aria-disabled="true"
              onClick={() => setModal('candado')}
            >
              <div className="ini-kpi-titulo">{nombre}</div>
              <div className="ref-kpi-candado">
                <Candado />
              </div>
              <div className="ini-kpi-nota">Disponible para socios</div>
            </button>
          ))}
        </div>

        <div className="ini-accesos ref-accesos">
          {TARJETAS.map((nombre) => (
            <button
              key={nombre}
              type="button"
              className="ini-acceso ref-bloqueada"
              aria-disabled="true"
              onClick={() => setModal('candado')}
            >
              <strong>{nombre}</strong>
              <span className="ref-solo-socios">
                <Candado />
                Solo socios
              </span>
            </button>
          ))}
        </div>
      </div>

      {modal === 'candado' && (
        <Modal
          titulo="Sección para socios"
          texto="Esta sección es para socios. Hazte socio para acceder a puntos, recompensas, capacitaciones y comunidad."
          onCerrar={cerrarModal}
          botones={[
            { texto: 'Cerrar', tipo: 'secundario', accion: cerrarModal },
            { texto: 'Quiero ser socio', tipo: 'primario', accion: () => setModal('pronto') },
          ]}
        />
      )}

      {modal === 'pronto' && (
        <Modal
          titulo="Próximamente"
          texto="Muy pronto podrás enviar tu solicitud desde aquí. Mientras tanto, acércate a tu agencia de la Cooperativa Padre Julián Lorente para conocer cómo afiliarte."
          onCerrar={cerrarModal}
          botones={[{ texto: 'Entendido', tipo: 'primario', accion: cerrarModal }]}
        />
      )}
    </div>
  )
}

export default InicioReferido
