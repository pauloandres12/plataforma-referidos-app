import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API } from '../api'
import BarraSocio from '../componentes/BarraSocio'
import './perfil.css'

function iniciales(nombres, apellidos) {
  return `${nombres[0] || ''}${apellidos[0] || ''}`.toUpperCase()
}

function formatearFecha(fecha) {
  return new Date(fecha).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })
}

function Perfil() {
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
        if (json.usuario.rol === 'administrador') {
          navigate('/admin')
          return
        }
        setUsuario(json.usuario)
        return fetch(`${API}/auth/mis-referidos`, { credentials: 'include' })
          .then((res) => {
            if (!res.ok) throw new Error('No se pudo cargar')
            return res.json()
          })
          .then((datos) => {
            setReferidos(datos.referidos)
            setCarga('listo')
          })
          .catch(() => setCarga('error'))
      })
      .catch(() => navigate('/login'))
  }, [navigate])

  if (!usuario) return <p style={{ padding: 32 }}>Cargando...</p>

  const enlace = `${window.location.origin}/invitacion?ref=${usuario.codigo_referido}`

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      window.prompt('Copia tu enlace:', enlace)
    }
  }

  const lista = filtro === 'todos' ? referidos : referidos.filter((r) => r.estado === filtro)
  const FILTROS = [
    { id: 'todos', texto: 'Todos' },
    { id: 'registrado', texto: 'Registrados' },
    { id: 'efectivo', texto: 'Efectivos' },
  ]

  return (
    <div className="perf-pagina">
      <BarraSocio usuario={usuario} />

      <div className="perf-columna">
        <div className="perf-tarjeta perf-cabecera">
          <div className="perf-avatar">{iniciales(usuario.nombres, usuario.apellidos)}</div>
          <div>
            <h1>
              {usuario.nombres} {usuario.apellidos}
            </h1>
            <p>Código {usuario.codigo_referido}</p>
            <span className="perf-etiqueta efectivo">Socio activo</span>
          </div>
        </div>

        <div className="perf-cifras">
          <div className="perf-tarjeta perf-cifra">
            <strong>{usuario.puntos}</strong>
            <small>Puntos</small>
          </div>
          <div className="perf-tarjeta perf-cifra">
            <strong>{usuario.invitados}</strong>
            <small>Invitados</small>
          </div>
          <div className="perf-tarjeta perf-cifra">
            <strong>{usuario.invitados_activos}</strong>
            <small>Efectivos</small>
          </div>
        </div>

        <div className="perf-tarjeta">
          <div className="perf-titulo">
            <h2>Mis referidos</h2>
            <button type="button" className="perf-copiar" onClick={copiar}>
              {copiado ? '¡Copiado!' : 'Copiar mi enlace'}
            </button>
          </div>

          <div className="perf-filtros">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="perf-filtro"
                aria-pressed={filtro === f.id}
                onClick={() => setFiltro(f.id)}
              >
                {f.texto}
              </button>
            ))}
          </div>

          {carga === 'cargando' && <p className="perf-mensaje">Cargando tus referidos...</p>}

          {carga === 'error' && (
            <p className="perf-mensaje error" role="alert">
              No se pudo cargar tu lista. Intenta de nuevo.
            </p>
          )}

          {carga === 'listo' && referidos.length === 0 && (
            <p className="perf-mensaje">Aún no tienes referidos. Comparte tu enlace para invitar a alguien.</p>
          )}

          {carga === 'listo' && referidos.length > 0 && (
            <ul className="perf-lista">
              {lista.length === 0 && <li className="perf-mensaje">No hay personas en esta etapa todavía.</li>}
              {lista.map((r) => (
                <li key={r.id} className="perf-fila">
                  <div className="perf-avatar chico">{iniciales(r.nombres, r.apellidos)}</div>
                  <div className="perf-datos">
                    <strong>
                      {r.nombres} {r.apellidos}
                    </strong>
                    <small>{formatearFecha(r.creado_en)}</small>
                  </div>
                  {r.estado === 'efectivo' ? (
                    <span className="perf-etiqueta efectivo">Efectivo +200</span>
                  ) : (
                    <span className="perf-etiqueta registrado">Registrado</span>
                  )}
                </li>
              ))}
            </ul>
          )}

          <p className="perf-nota">Un referido es efectivo cuando abre su cuenta de socio en la Cooperativa.</p>
        </div>
      </div>
    </div>
  )
}

export default Perfil
