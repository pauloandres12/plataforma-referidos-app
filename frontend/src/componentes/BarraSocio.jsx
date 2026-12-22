import { NavLink, useNavigate } from 'react-router-dom'
import { API } from '../api'
import './barrasocio.css'
import logoIcono from '../assets/login/logo-icono.svg'

function BarraSocio({ usuario }) {
  const navigate = useNavigate()
  const iniciales = `${usuario.nombres[0] || ''}${usuario.apellidos[0] || ''}`.toUpperCase()

  const cerrarSesion = async () => {
    await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' })
    navigate('/login')
  }

  return (
    <header className="bs-barra">
      <div className="bs-marca">
        <div className="bs-logo">
          <img src={logoIcono} alt="" />
        </div>
        <div>
          <div className="bs-marca-nombre">
            Coopera <span>++</span>
          </div>
          <div className="bs-marca-sub">PADRE JULIÁN LORENTE</div>
        </div>
      </div>

      <nav className="bs-enlaces">
        <NavLink to="/inicio">Inicio</NavLink>
        <NavLink to="/perfil">Perfil</NavLink>
        <span className="bs-pronto">
          Capacitaciones <small className="bs-etiqueta">Próximamente</small>
        </span>
      </nav>

      <div className="bs-derecha">
        <button type="button" className="bs-campana" aria-label="Notificaciones">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
        </button>
        <div className="bs-avatar">{iniciales}</div>
        <button type="button" className="bs-salir" onClick={cerrarSesion}>
          Salir
        </button>
      </div>
    </header>
  )
}

export default BarraSocio
