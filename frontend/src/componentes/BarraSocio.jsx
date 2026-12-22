import { NavLink, useNavigate } from 'react-router-dom'
import { API } from '../api'
import './barrasocio.css'
import Notificaciones from './Notificaciones'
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
        <Notificaciones />
        <div className="bs-avatar">{iniciales}</div>
        <button type="button" className="bs-salir" onClick={cerrarSesion}>
          Salir
        </button>
      </div>
    </header>
  )
}

export default BarraSocio
