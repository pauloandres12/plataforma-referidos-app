import { useEffect, useState } from 'react'
import { API } from '../api'
import './carteraadmin.css'

const MAX_BYTES = 2 * 1024 * 1024 // 2 MB, igual que el límite del servidor

function CarteraAdmin() {
  const [archivo, setArchivo] = useState(null)
  const [claveInput, setClaveInput] = useState(0) // cambiarla vacía el selector de archivo
  const [errorArchivo, setErrorArchivo] = useState(null)
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState(null)

  // Escape cierra el diálogo de confirmación
  useEffect(() => {
    if (!confirmando) return
    const alPresionar = (e) => {
      if (e.key === 'Escape') setConfirmando(false)
    }
    document.addEventListener('keydown', alPresionar)
    return () => document.removeEventListener('keydown', alPresionar)
  }, [confirmando])

  const elegirArchivo = (e) => {
    const elegido = e.target.files[0] || null
    setResultado(null)
    setError(null)
    setErrorArchivo(null)
    if (elegido && elegido.size === 0) {
      setErrorArchivo('El archivo está vacío.')
      setArchivo(null)
    } else if (elegido && elegido.size > MAX_BYTES) {
      setErrorArchivo('El archivo pesa más de 2 MB.')
      setArchivo(null)
    } else {
      setArchivo(elegido)
    }
  }

  const procesar = async () => {
    setConfirmando(false)
    setEnviando(true)
    setResultado(null)
    setError(null)
    try {
      const contenido = await archivo.text()
      const res = await fetch(`${API}/cartera/importar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ contenido }),
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok) {
        setResultado(json)
        setArchivo(null)
        setClaveInput((n) => n + 1)
      } else if (res.status === 401 || res.status === 403) {
        setError('Tu sesión no tiene permiso para esta acción.')
      } else {
        setError(json.mensaje || 'No se pudo procesar el archivo. Intenta de nuevo.')
      }
    } catch {
      setError('No se pudo procesar el archivo. Intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  const resumen = resultado && resultado.resumen

  return (
    <div className="car-seccion">
      <h1>Anexo de cartera</h1>
      <p className="car-sub">
        Sube el archivo CSV de la cartera para marcar como efectivos a los referidos que ya abrieron su cuenta de
        socio. El archivo debe tener una columna llamada cedula. No se guarda: solo se usa para comparar.
      </p>

      <div className="car-tarjeta">
        <label className="car-etiqueta" htmlFor="car-archivo">
          Archivo CSV
        </label>
        <input
          key={claveInput}
          id="car-archivo"
          className="car-archivo"
          type="file"
          accept=".csv,text/csv,.txt"
          onChange={elegirArchivo}
          disabled={enviando}
        />
        {errorArchivo && <span className="car-error-campo">{errorArchivo}</span>}

        <button
          type="button"
          className="car-boton"
          disabled={!archivo || enviando}
          onClick={() => setConfirmando(true)}
        >
          {enviando ? 'Procesando...' : 'Procesar archivo'}
        </button>
      </div>

      {error && (
        <div className="car-aviso error" role="alert">
          {error}
        </div>
      )}

      {resumen && (
        <div className="car-tarjeta" role="status">
          <h2>{resultado.mensaje}</h2>

          <div className="car-cifras">
            <div>
              <strong>{resumen.filas_leidas}</strong>
              <small>Filas leídas</small>
            </div>
            <div>
              <strong>{resumen.cedulas_validas}</strong>
              <small>Cédulas válidas</small>
            </div>
            <div>
              <strong>{resumen.referidos_actualizados}</strong>
              <small>Referidos actualizados</small>
            </div>
            <div>
              <strong>{resumen.sin_coincidencia}</strong>
              <small>Sin coincidencia</small>
            </div>
          </div>
          <p className="car-nota">
            Sin coincidencia incluye cédulas que no son de referidos o que ya eran efectivos.
          </p>

          {resumen.referidos_actualizados === 0 ? (
            <p className="car-vacio">Ningún referido cambió de estado.</p>
          ) : (
            <ul className="car-lista">
              {resultado.actualizados.map((a, i) => (
                <li key={i}>
                  {a.nombres} {a.apellidos} · +{a.puntos} puntos
                </li>
              ))}
            </ul>
          )}
          {resumen.referidos_actualizados > resultado.actualizados.length && (
            <p className="car-nota">Se muestran los primeros {resultado.actualizados.length}.</p>
          )}
        </div>
      )}

      {confirmando && (
        <div className="car-fondo">
          <div className="car-dialogo" role="dialog" aria-modal="true" aria-labelledby="car-dialogo-titulo">
            <h2 id="car-dialogo-titulo">Confirmar proceso</h2>
            <p>
              Se marcarán como efectivos los referidos que coincidan y se sumarán puntos a quienes los invitaron. Esta
              acción no se puede deshacer. ¿Continuar?
            </p>
            <div className="car-dialogo-botones">
              <button type="button" className="car-boton gris" onClick={() => setConfirmando(false)} autoFocus>
                Cancelar
              </button>
              <button type="button" className="car-boton" onClick={procesar}>
                Procesar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CarteraAdmin
