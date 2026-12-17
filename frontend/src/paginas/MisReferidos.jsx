import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API } from '../api'
import './inicio.css'
import './misreferidos.css'
import logoIcono from '../assets/login/logo-icono.svg'

const PRODUCTO = { ahorro: 'Ahorro', credito: 'Crédito', inversion: 'Inversión' }

const ETAPAS = {
  registrado: { etiqueta: 'REGISTRADO', nota: 'Aún no es socio' },
  efectivo: { etiqueta: 'EFECTIVO', nota: 'Ya es socio' },
}

function formatearFecha(fecha) {
  return new Date(fecha).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })
}

function MisReferidos() {
  const navigate = useNavigate()
  const [usuario, setUsuario] = useState(null)
  const [referidos, setReferidos] = useState([])
  const [carga, setCarga] = useState('cargando') // 'cargando', 'listo' o 'error'
  const [filtro, setFiltro] = useState('todos') // 'todos', 'registrado' o 'efectivo'
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    fetch(`${API}/auth/yo`, { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error('Sin sesión')
        return res.json()
      })
      .then((json) => {
        const rol = json.usuario.rol
        if (rol === 'administrador') navigate('/admin')
        else if (rol === 'referido') navigate('/referido')
        else if (rol !== 'socio') navigate('/inicio')
        else {
          setUsuario(json.usuario)
          cargarReferidos()
        }
      })
      .catch(() => navigate('/login'))

    function cargarReferidos() {
      fetch(`${API}/auth/mis-referidos`, { credentials: 'include' })
        .then((res) => {
          if (!res.ok) throw new Error('No se pudo cargar')
          return res.json()
        })
        .then((json) => {
          setReferidos(json.referidos)
          setCarga('listo')
        })
        .catch(() => setCarga('error'))
    }
  }, [navigate])

  const cerrarSesion = async () => {
    await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' })
    navigate('/login')
  }

  if (!usuario) return <p style={{ padding: 32 }}>Cargando...</p>

  const enlace = `${window.location.origin}/invitacion?ref=${usuario.codigo_referido}`
  const iniciales = `${usuario.nombres[0] || ''}${usuario.apellidos[0] || ''}`.toUpperCase()

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      window.prompt('Copia tu enlace:', enlace)
    }
  }

  const contar = (etapa) => referidos.filter((r) => r.etapa === etapa).length
  const FILTROS = [
    { id: 'todos', texto: 'Todos', cantidad: referidos.length },
    { id: 'registrado', texto: 'Registrados', cantidad: contar('registrado') },
    { id: 'efectivo', texto: 'Efectivos', cantidad: contar('efectivo') },
  ]
  const lista = filtro === 'todos' ? referidos : referidos.filter((r) => r.etapa === filtro)

  return (
    <div className="ini-pagina mr-pagina">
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
          <Link to="/inicio">Inicio</Link>
          <span className="activo" aria-current="page">
            Mis Referidos
          </span>
          <span title="Próximamente">Puntos y Recompensas</span>
          <span title="Próximamente">Aprende</span>
          <span title="Próximamente">Comunidad</span>
        </div>

        <div className="ini-derecha">
          <span className="ini-puntos-pill">★ 0 pts</span>
          <span className="ini-estado-pill">SOCIO ACTIVO</span>
          <div className="ini-avatar">{iniciales}</div>
          <div className="ini-usuario">
            {usuario.nombres} {usuario.apellidos[0]}.
            <small>{usuario.codigo_referido}</small>
          </div>
          <button className="ini-salir" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <div className="ini-contenido">
        <div className="mr-titulo">
          <div className="ini-saludo">
            <h1>Mis Referidos</h1>
            <p>Seguimiento de las personas que invitaste</p>
          </div>
          <div className="mr-acciones">
            <span className="mr-aviso" aria-live="polite">
              {copiado ? 'Enlace copiado' : ''}
            </span>
            <button className="mr-copiar" onClick={copiar}>
              Copiar mi enlace
            </button>
          </div>
        </div>

        <div className="mr-etapas">
          <div className="mr-etapa registrado">
            <span className="mr-etapa-numero">1</span>
            <div>
              <strong>1. Registrado</strong>
              <small>La persona creó su cuenta con tu enlace</small>
            </div>
          </div>
          <div className="mr-etapa efectivo">
            <span className="mr-etapa-numero">2</span>
            <div>
              <strong>2. Efectivo</strong>
              <small>La persona ya es socio de la Cooperativa</small>
            </div>
          </div>
        </div>

        <div className="mr-filtros">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="mr-filtro"
              aria-pressed={filtro === f.id}
              onClick={() => setFiltro(f.id)}
            >
              {f.texto} ({f.cantidad})
            </button>
          ))}
        </div>

        {carga === 'cargando' && <p className="mr-mensaje">Cargando tus referidos...</p>}

        {carga === 'error' && (
          <p className="mr-mensaje error" role="alert">
            No se pudo cargar tu lista. Intenta de nuevo.
          </p>
        )}

        {carga === 'listo' && referidos.length === 0 && (
          <p className="mr-mensaje">Todavía no has invitado a nadie. Comparte tu enlace para empezar.</p>
        )}

        {carga === 'listo' && referidos.length > 0 && (
          <div className="mr-lista-caja">
            <ul className="mr-lista">
              {lista.length === 0 && <li className="mr-sin-resultados">No hay personas en esta etapa todavía.</li>}
              {lista.map((r, i) => (
                <li key={i} className="mr-persona">
                  <div className="ini-avatar">{`${r.nombres[0] || ''}${r.apellidos[0] || ''}`.toUpperCase()}</div>
                  <div className="mr-datos">
                    <strong>
                      {r.nombres} {r.apellidos}
                    </strong>
                    <small>
                      {PRODUCTO[r.producto] || '—'} · {formatearFecha(r.fecha)}
                    </small>
                  </div>
                  <span className={`mr-etiqueta ${r.etapa}`}>{ETAPAS[r.etapa].etiqueta}</span>
                  <span className="mr-nota">{ETAPAS[r.etapa].nota}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

export default MisReferidos
