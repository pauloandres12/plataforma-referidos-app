CREATE DATABASE IF NOT EXISTS plataforma_referidos
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE plataforma_referidos;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombres VARCHAR(100) NOT NULL,
  apellidos VARCHAR(100) NOT NULL,
  identificacion VARCHAR(20) NOT NULL UNIQUE,
  correo VARCHAR(150) NOT NULL UNIQUE,
  telefono VARCHAR(20),
  producto_interes ENUM('ahorro', 'credito', 'inversion') NULL,
  contrasena_hash VARCHAR(255) NOT NULL,
  foto VARCHAR(255),
  perfil_privado BOOLEAN NOT NULL DEFAULT FALSE,
  rol ENUM('socio','administrador') NOT NULL DEFAULT 'socio',
  estado ENUM('pendiente', 'activa', 'inactiva') NOT NULL DEFAULT 'pendiente',
  codigo_referido VARCHAR(20) UNIQUE,
  referido_por INT NULL,
  acepto_politica BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_usuarios_referido_por
    FOREIGN KEY (referido_por) REFERENCES usuarios(id) ON DELETE SET NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS referidos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cedula VARCHAR(10) NOT NULL,
  nombres VARCHAR(100) NOT NULL,
  apellidos VARCHAR(100) NOT NULL,
  invitado_por INT NOT NULL,
  estado ENUM('registrado', 'efectivo') NOT NULL DEFAULT 'registrado',
  consentimiento_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  efectivo_en TIMESTAMP NULL DEFAULT NULL,
  CONSTRAINT uq_referido_cedula UNIQUE (cedula),
  CONSTRAINT fk_referidos_invitado_por
    FOREIGN KEY (invitado_por) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_referidos_invitado_por (invitado_por)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS movimientos_puntos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  puntos INT NOT NULL,
  motivo VARCHAR(50) NOT NULL,
  referido_id INT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_movimientos_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_movimientos_referido
    FOREIGN KEY (referido_id) REFERENCES referidos(id) ON DELETE SET NULL,
  UNIQUE KEY uq_punto_referido (usuario_id, motivo, referido_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS publicaciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tipo ENUM('noticia', 'evento', 'capacitacion', 'campana') NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  contenido TEXT NOT NULL,
  fecha_evento DATETIME NULL,
  lugar VARCHAR(150) NULL,
  permite_inscripcion BOOLEAN NOT NULL DEFAULT FALSE,
  enlace_externo VARCHAR(255) NULL,
  publicada BOOLEAN NOT NULL DEFAULT TRUE,
  creado_por INT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_publicaciones_creado_por
    FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL,
  INDEX idx_publicaciones_fecha (publicada, creado_en)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inscripciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  publicacion_id INT NOT NULL,
  usuario_id INT NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inscripciones_publicacion
    FOREIGN KEY (publicacion_id) REFERENCES publicaciones(id) ON DELETE CASCADE,
  CONSTRAINT fk_inscripciones_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  UNIQUE KEY uq_inscripcion (publicacion_id, usuario_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notificaciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  tipo ENUM('referido_efectivo', 'publicacion') NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  mensaje VARCHAR(255) NOT NULL,
  publicacion_id INT NULL,
  referido_id INT NULL,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  creada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_publicacion
    FOREIGN KEY (publicacion_id) REFERENCES publicaciones(id) ON DELETE SET NULL,
  CONSTRAINT fk_notif_referido
    FOREIGN KEY (referido_id) REFERENCES referidos(id) ON DELETE SET NULL,
  INDEX idx_notif_usuario (usuario_id, leida)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
