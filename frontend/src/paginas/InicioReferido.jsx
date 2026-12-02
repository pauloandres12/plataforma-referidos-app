import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API } from '../api'
import './inicio.css'
import logoIcono from '../assets/login/logo-icono.svg'

function InicioReferido() {
  const navigate = useNavigate()
  const [usuario, setUsuario] = useState(null)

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

  return (
    <div className="ini-pagina">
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

        <div className="ini-derecha">
          <button className="ini-salir" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <div className="ini-contenido">
        <div className="ini-saludo">
          <h1>Bienvenido, {usuario.nombres}</h1>
        </div>
      </div>
    </div>
  )
}

export default InicioReferido
