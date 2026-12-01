# Plataforma de Referidos y Fidelización (Coopera ++)

Proyecto universitario de Ingeniería Web para la Cooperativa de Ahorro y Crédito Padre Julián Lorente. Autores: Paulo Bustamante y Javier Viñán.

## Reglas de trabajo
- Responde siempre en español y explica de forma sencilla; soy principiante.
- Haz cambios pequeños y muéstrame qué cambió antes de seguir.
- Mantén todo lo más simple posible. No agregues librerías ni funciones que no pedí.
- Nunca leas, muestres ni subas backend/.env (tiene secretos).
- No hagas git commit ni git push sin que yo lo pida. Antes de cada commit, muéstrame git status.
- En los commits, nunca agregues líneas de Co-Authored-By, Claude-Session ni "Generated with Claude Code". El mensaje del commit debe ser solo el texto que yo indique.

## Stack
- Frontend: React con JavaScript y Vite, React Router, CSS normal. Sin TypeScript ni librerías de UI.
- Backend: Node.js con Express, mysql2 con SQL directo (sin ORM), nodemon.
- Base de datos: MySQL en MAMP (puerto 8889), base plataforma_referidos.
- Seguridad: bcrypt, JWT en cookie httpOnly, helmet, cors, roles (socio, administrador, gestor).

## Diseño
Figma COOPERA: https://www.figma.com/design/zk6TpAjDzCbXswSeBreAba/COOPERA (pantalla del login: "01 Iniciar sesión", nodo 22:2). Los íconos del Figma se guardan dentro del proyecto, no se usan enlaces temporales.

## Decisión del login
Solo avisos de "Este campo es obligatorio" y un mensaje de datos incorrectos. Sin conteo de intentos fallidos ni bloqueo de cuenta por ahora.

## Cómo se ejecuta
- Backend: cd backend y npm run dev (puerto 3000).
- Frontend: cd frontend y npm run dev (puerto 5173).
- MAMP debe estar en Start. Cuenta de prueba: prueba@correo.com.
