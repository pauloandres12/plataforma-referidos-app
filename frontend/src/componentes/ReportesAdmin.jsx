import { useEffect, useState } from 'react'
import { API } from '../api'
import './reportesadmin.css'

const TEXTO_ESTADO = { todos: 'Todos', registrado: 'Registrados', efectivo: 'Efectivos' }

function formatearFecha(fecha) {
  return new Date(fecha).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Las fechas de los filtros llegan como AAAA-MM-DD; se arman en hora local para no correr un día
function formatearFechaFiltro(texto) {
  if (!texto) return '—'
  const [anio, mes, dia] = texto.split('-').map(Number)
  return formatearFecha(new Date(anio, mes - 1, dia))
}

function ReportesAdmin() {
  const [estado, setEstado] = useState('todos')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [errorFiltros, setErrorFiltros] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState(null)
  const [reporte, setReporte] = useState(null) // { resumen, filas, truncado, generado, filtros }

  // Mientras esta pantalla está abierta, la impresión solo muestra .rep-imprimible
  useEffect(() => {
    document.body.classList.add('rep-imprimiendo')
    return () => document.body.classList.remove('rep-imprimiendo')
  }, [])

  const generar = async (filtros) => {
    setEnviando(true)
    setError(null)
    try {
      const parametros = new URLSearchParams()
      if (filtros.estado) parametros.set('estado', filtros.estado)
      if (filtros.desde) parametros.set('desde', filtros.desde)
      if (filtros.hasta) parametros.set('hasta', filtros.hasta)
      const res = await fetch(`${API}/reportes/referidos?${parametros.toString()}`, { credentials: 'include' })
      const json = await res.json().catch(() => ({}))
      if (res.ok) {
        setReporte({ ...json, generado: new Date(), filtros })
      } else {
        setReporte(null)
        setError(
          res.status === 401 || res.status === 403
            ? 'Tu sesión no tiene permiso para esta acción.'
            : json.mensaje || 'No se pudo generar el reporte. Intenta de nuevo.'
        )
      }
    } catch {
      setReporte(null)
      setError('No se pudo generar el reporte. Intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  // Al abrir la pantalla se genera el reporte con "todos" y sin fechas
  useEffect(() => {
    generar({ estado: 'todos', desde: '', hasta: '' })
  }, [])

  const alEnviar = (e) => {
    e.preventDefault()
    if (enviando) return
    if (desde && hasta && desde > hasta) {
      setErrorFiltros('La fecha inicial no puede ser mayor que la final.')
      return
    }
    setErrorFiltros(null)
    generar({ estado, desde, hasta })
  }

  const resumen = reporte && reporte.resumen

  return (
    <div className="rep-seccion">
      <h1>Reporte de referidos</h1>
      <p className="rep-sub">
        Consulta los referidos por estado y fecha de registro. El reporte no incluye cédulas, correos ni teléfonos de
        los invitados.
      </p>

      <form className="rep-filtros" onSubmit={alEnviar} noValidate>
        <div className="rep-campo">
          <label htmlFor="rep-estado">Estado</label>
          <select id="rep-estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="todos">Todos</option>
            <option value="registrado">Registrados</option>
            <option value="efectivo">Efectivos</option>
          </select>
        </div>
        <div className="rep-campo">
          <label htmlFor="rep-desde">Desde</label>
          <input id="rep-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div className="rep-campo">
          <label htmlFor="rep-hasta">Hasta</label>
          <input id="rep-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <button type="submit" className="rep-boton" disabled={enviando}>
          {enviando ? 'Generando...' : 'Generar reporte'}
        </button>
      </form>

      {errorFiltros && <span className="rep-error-campo">{errorFiltros}</span>}

      {error && (
        <div className="rep-aviso" role="alert">
          {error}
        </div>
      )}

      {reporte && (
        <>
          <div className="rep-acciones">
            <button type="button" className="rep-boton" onClick={() => window.print()}>
              Descargar PDF
            </button>
            <small>En la ventana de impresión elige «Guardar como PDF».</small>
          </div>

          <div className="rep-imprimible">
            <div className="rep-encabezado-impresion">
              <strong>Cooperativa de Ahorro y Crédito Padre Julián Lorente</strong>
              <h2>Reporte de referidos</h2>
              <p>
                Generado el {reporte.generado.toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
              <p>
                Estado: {TEXTO_ESTADO[reporte.filtros.estado]} · Desde: {formatearFechaFiltro(reporte.filtros.desde)} ·
                Hasta: {formatearFechaFiltro(reporte.filtros.hasta)}
              </p>
            </div>

            <div className="rep-cifras">
              <div>
                <strong>{resumen.total}</strong>
                <small>Total</small>
              </div>
              <div>
                <strong>{resumen.registrados}</strong>
                <small>Registrados</small>
              </div>
              <div>
                <strong>{resumen.efectivos}</strong>
                <small>Efectivos</small>
              </div>
              <div>
                <strong>{resumen.puntos_entregados}</strong>
                <small>Puntos entregados</small>
              </div>
            </div>

            {reporte.truncado && (
              <p className="rep-nota">
                Se muestran los primeros 1000 registros; usa los filtros para acotar el reporte.
              </p>
            )}

            {reporte.filas.length === 0 ? (
              <p className="rep-vacio">No hay referidos con esos filtros.</p>
            ) : (
              <div className="rep-tabla-caja">
                <table className="rep-tabla">
                  <thead>
                    <tr>
                      <th>Fecha de registro</th>
                      <th>Referido</th>
                      <th>Invitado por</th>
                      <th>Estado</th>
                      <th>Efectivo desde</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporte.filas.map((f, i) => (
                      <tr key={i}>
                        <td>{formatearFecha(f.creado_en)}</td>
                        <td>
                          {f.referido_nombres} {f.referido_apellidos}
                        </td>
                        <td>
                          {f.socio_nombres} {f.socio_apellidos}
                          <small>{f.codigo_referido}</small>
                        </td>
                        <td>
                          <span className={`rep-etiqueta ${f.estado}`}>
                            {f.estado === 'efectivo' ? 'Efectivo' : 'Registrado'}
                          </span>
                        </td>
                        <td>{f.efectivo_en ? formatearFecha(f.efectivo_en) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="rep-pie">Documento generado por la plataforma Coopera ++. Uso interno de la Cooperativa.</p>
          </div>
        </>
      )}
    </div>
  )
}

export default ReportesAdmin
