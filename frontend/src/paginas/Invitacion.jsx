import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { API } from '../api'
import './invitacion.css'
import logoIcono from '../assets/login/logo-icono.svg'
import iconoAlerta from '../assets/login/alerta.svg'

const VACIO = { cedula: '', nombres: '', apellidos: '' }

function validar(datos, acepto) {
  const e = {}
  const cedula = datos.cedula.trim()
  const nombres = datos.nombres.trim()
  const apellidos = datos.apellidos.trim()

  if (!cedula) e.cedula = 'Este campo es obligatorio'
  else if (!/^\d{10}$/.test(cedula)) e.cedula = 'La cédula debe tener 10 dígitos.'

  if (!nombres) e.nombres = 'Este campo es obligatorio'
  else if (nombres.length < 2) e.nombres = 'Escribe al menos 2 caracteres'

  if (!apellidos) e.apellidos = 'Este campo es obligatorio'
  else if (apellidos.length < 2) e.apellidos = 'Escribe al menos 2 caracteres'

  if (!acepto) e.acepto = 'Debes aceptar el tratamiento de tus datos para continuar.'
  return e
}

function Invitacion() {
  const [params] = useSearchParams()
  const codigo = (params.get('ref') || '').trim()

  const [invitante, setInvitante] = useState(null)
  const [enlaceMalo, setEnlaceMalo] = useState(false)
  const [datos, setDatos] = useState(VACIO)
  const [acepto, setAcepto] = useState(false)
  const [errores, setErrores] = useState({})
  const [errorGeneral, setErrorGeneral] = useState('')
  const [cargando, setCargando] = useState(false)
  const [exito, setExito] = useState('') // mensaje del servidor cuando se registró

  // Con ?ref=CODIGO buscamos quién invita
  useEffect(() => {
    if (!codigo) return
    fetch(`${API}/auth/invitacion/${encodeURIComponent(codigo)}`)
      .then((res) => {
        if (!res.ok) throw new Error('Código no válido')
        return res.json()
      })
      .then((json) => setInvitante(json.invitante))
      .catch(() => setEnlaceMalo(true))
  }, [codigo])

  const cambiar = (campo, valor) => {
    setDatos({ ...datos, [campo]: valor })
    setErrores({ ...errores, [campo]: '' })
    setErrorGeneral('')
  }

  const enviar = async (e) => {
    e.preventDefault()
    setErrorGeneral('')

    const nuevos = validar(datos, acepto)
    setErrores(nuevos)
    if (Object.keys(nuevos).length > 0) return

    setCargando(true)
    try {
      const res = await fetch(`${API}/invitaciones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo,
          cedula: datos.cedula.trim(),
          nombres: datos.nombres.trim(),
          apellidos: datos.apellidos.trim(),
          acepta_datos: acepto,
        }),
      })
      const json = await res.json()
      if (res.status === 201) {
        setExito(json.mensaje)
      } else {
        setErrorGeneral(json.mensaje)
      }
    } catch {
      setErrorGeneral('No se pudo conectar con el servidor')
    } finally {
      setCargando(false)
    }
  }

  const iniciales = invitante
    ? `${invitante.nombres[0] || ''}${invitante.apellidos[0] || ''}`.toUpperCase()
    : ''

  const enlaceNoValido = !codigo || enlaceMalo

  return (
    <div className="inv-pagina">
      <header className="inv-header">
        <div className="inv-logo">
          <img src={logoIcono} alt="" />
        </div>
        <div>
          <div className="inv-marca-nombre">
            Coopera <span>++</span>
          </div>
          <div className="inv-marca-sub">COOPERATIVA PADRE JULIÁN LORENTE</div>
        </div>
      </header>

      {invitante && (
        <div className="inv-banda">
          <div className="inv-avatar">{iniciales}</div>
          <div>
            <strong>
              Te invitó {invitante.nombres} {invitante.apellidos}
            </strong>
            <small>Socio activo • Programa de Beneficios Coopera ++</small>
          </div>
        </div>
      )}

      <main className="inv-main">
        <div className="inv-tarjeta">
          {enlaceNoValido && <p className="inv-aviso-enlace">Este enlace no es válido.</p>}

          {!enlaceNoValido && !invitante && <p className="inv-cargando">Cargando...</p>}

          {!enlaceNoValido && invitante && exito && (
            <div className="inv-exito">
              <div className="inv-check">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h2>¡Listo!</h2>
              <p>{exito}</p>
              <div className="inv-siguiente">
                <b>Siguiente paso:</b> acércate a la Cooperativa con tu cédula para abrir tu cuenta de socio.
              </div>
            </div>
          )}

          {!enlaceNoValido && invitante && !exito && (
            <>
              <h2>Acepta tu invitación</h2>
              <p className="inv-subtitulo">Déjanos tus datos básicos para registrar esta invitación.</p>

              <form className="inv-form" onSubmit={enviar} noValidate>
                <div className="inv-campo">
                  <label className="inv-etiqueta" htmlFor="cedula">
                    Cédula
                  </label>
                  <input
                    id="cedula"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    autoComplete="off"
                    placeholder="1102938475"
                    value={datos.cedula}
                    className={errores.cedula ? 'invalido' : ''}
                    onChange={(e) => cambiar('cedula', e.target.value.replace(/\D/g, ''))}
                  />
                  {errores.cedula && <p className="inv-aviso">{errores.cedula}</p>}
                </div>

                <div className="inv-campo">
                  <label className="inv-etiqueta" htmlFor="nombres">
                    Nombres
                  </label>
                  <input
                    id="nombres"
                    type="text"
                    maxLength={100}
                    autoComplete="given-name"
                    placeholder="Ej. Juan Andrés"
                    value={datos.nombres}
                    className={errores.nombres ? 'invalido' : ''}
                    onChange={(e) => cambiar('nombres', e.target.value)}
                  />
                  {errores.nombres && <p className="inv-aviso">{errores.nombres}</p>}
                </div>

                <div className="inv-campo">
                  <label className="inv-etiqueta" htmlFor="apellidos">
                    Apellidos
                  </label>
                  <input
                    id="apellidos"
                    type="text"
                    maxLength={100}
                    autoComplete="family-name"
                    placeholder="Ej. Pérez Mora"
                    value={datos.apellidos}
                    className={errores.apellidos ? 'invalido' : ''}
                    onChange={(e) => cambiar('apellidos', e.target.value)}
                  />
                  {errores.apellidos && <p className="inv-aviso">{errores.apellidos}</p>}
                </div>

                <div className="inv-campo">
                  <label className="inv-check-texto" htmlFor="acepto">
                    <input
                      id="acepto"
                      type="checkbox"
                      checked={acepto}
                      onChange={(e) => {
                        setAcepto(e.target.checked)
                        setErrores({ ...errores, acepto: '' })
                        setErrorGeneral('')
                      }}
                    />
                    <span>
                      Acepto que la Cooperativa Padre Julián Lorente use mis datos para registrar esta invitación y
                      contactarme.
                    </span>
                  </label>
                  {errores.acepto && <p className="inv-aviso">{errores.acepto}</p>}
                </div>

                <button type="submit" className="inv-boton" disabled={cargando}>
                  {cargando ? 'Enviando...' : 'Enviar'}
                </button>

                {errorGeneral && (
                  <div className="inv-error" role="alert">
                    <img src={iconoAlerta} alt="" />
                    <span>{errorGeneral}</span>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default Invitacion
