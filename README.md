# Red de Bicicletas: autenticación con Passport y JWT

Aplicación Node.js + Express + MongoDB que muestra en un mapa de Tegucigalpa las bicicletas de una red. Continúa el proyecto [`red_bicicletas_mongo`](https://github.com/SnakeFirts/red_bicicletas_mongo) y le agrega:

- **Registro y verificación de cuentas** por correo electrónico.
- **Inicio de sesión con Passport** (estrategia local y sesiones guardadas en MongoDB).
- **Recuperación de contraseña** mediante un link con vencimiento.
- **API REST de bicicletas protegida con JWT**.

Las evidencias (capturas de código, correo, vistas y Postman) están en [`evidencias/capturas.pdf`](evidencias/capturas.pdf).

## Tecnologías

Node.js 20+, Express 4, Pug, MongoDB y Mongoose, Passport (`passport-local`), `express-session` con `connect-mongo`, `bcrypt`, `jsonwebtoken`, Nodemailer, Helmet, `express-rate-limit`, Leaflet y OpenStreetMap, Jasmine, Postman.

## Cómo correrlo

Requisitos: Node 20 o superior y MongoDB corriendo en local (en macOS: `brew services start mongodb-community`).

```bash
git clone https://github.com/SnakeFirts/red_bicicletas_auth.git
cd red_bicicletas_auth
npm install
cp .env.example .env
```

Abre `.env` y completa `SESSION_SECRET` y `JWT_SECRET`. Cada uno debe ser distinto y de al menos 32 caracteres; se generan con:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Después:

```bash
npm run seed        # crea un usuario demo ya verificado y 4 bicicletas; imprime la contraseña
npm run devstart    # http://localhost:3000   (o npm start)
npm test            # 44 tests; usan la base testdb, no tocan red_bicicletas
```

Si `MAIL_HOST` queda vacío, los correos se envían a una cuenta de prueba de [Ethereal](https://ethereal.email) y la consola imprime el link para abrirlos (`[mail] Vista previa del correo: ...`). Para usar un SMTP real, se completan `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS` y `MAIL_FROM`.

## Requisitos de la consigna y dónde está cada uno

| # | Requisito | Dónde |
|---|-----------|-------|
| 1 | Atributos del usuario con sus restricciones: `email`, `password`, `passwordResetToken`, `passwordResetTokenExpires`, `verificado` | `models/usuario.js` |
| 2 | Modelo Token: referencia al usuario, token y fecha de creación | `models/token.js` |
| 3 | Email ejecutado en algún paso | `config/mailer.js`, `controllers/authController.js` |
| 4 | Email de bienvenida con link de verificación | `enviarBienvenida()` en `controllers/authController.js` |
| 5 | Vistas de login, recuperación de contraseña y demás | `views/` |
| 6 | `serializeUser` y `deserializeUser` | `config/passport.js` |
| 7 | Credenciales correctas e incorrectas | `controllers/authController.js`, `spec/web/auth_web.spec.js` |
| 8 | Acceso directo por URL sin sesión redirige al login | `middleware/auth.js` (`loggedIn`) |
| 9 | Postman: autenticarse y recibir un token | `POST /api/auth/authenticate` |
| 10 | Postman: bicicletas con token válido y error sin token | `middleware/auth.js` (`validarJWT`), `postman/` |

## Rutas

**Web (sesión + Passport + CSRF)**

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/` | Mapa de bicicletas (protegida) |
| GET | `/bicicletas/datos` | Bicicletas en JSON para el mapa (protegida) |
| POST | `/bicicletas` | Agrega una bicicleta desde el mapa (protegida) |
| GET / POST | `/login`, `/registro` | Inicio de sesión y registro |
| POST | `/logout` | Cierra la sesión |
| GET | `/token/confirmation/:token` | Verifica la cuenta desde el link del correo |
| GET / POST | `/token/resend` | Reenvía el correo de verificación |
| GET / POST | `/forgot-password` | Pide el link de recuperación |
| GET / POST | `/reset-password/:token` | Elige una nueva contraseña |

**API REST (JWT, sin cookies)**

| Método | Ruta | Respuestas |
|---|---|---|
| POST | `/api/auth/authenticate` | 200 con token · 400 · 401 · 403 (cuenta sin verificar) |
| GET | `/api/bicicletas` | 200 · 401 |
| POST | `/api/bicicletas/create` | 201 · 400 · 409 (code repetido) |
| PUT | `/api/bicicletas/update` | 200 · 400 · 404 |
| DELETE | `/api/bicicletas/delete` | 204 · 404 |

El token se envía en el header `x-access-token` o como `Authorization: Bearer <token>`. Se obtiene con:

```json
POST /api/auth/authenticate
{ "email": "demo@example.com", "password": "..." }
```

En `postman/red_bicicletas_auth.postman_collection.json` hay una colección lista para importar. La petición 1 guarda el token en una variable que usan las demás.

## Estructura

```
app.js                 Middlewares, sesión, Passport y rutas
bin/www                Conexión a MongoDB y arranque del servidor
config/                Variables de entorno, Passport y envío de correo
middleware/            loggedIn y validarJWT, CSRF y límites de intentos
models/                Usuario, Token y Bicicleta
controllers/           Lógica web; controllers/api/ para la API
routes/                Rutas web; routes/api/ para la API
views/ y public/       Vistas Pug, estilos y JavaScript del mapa
scripts/seed.js        Datos de ejemplo
spec/                  Tests de modelos, API y flujo web
postman/               Colección de Postman
```

## Decisiones de diseño

- **Web y API separadas.** La web usa sesiones y la API usa JWT sin cookies. Por eso el mapa ya no consulta `/api/bicicletas`: obtiene sus datos de `/bicicletas/datos`, que se protege con la sesión.
- **Contraseñas con bcrypt.** Se hashean en un hook `pre('save')` y solo cuando el campo cambia, para no hashear un hash en cada `save()`. El máximo es de 72 caracteres, que es el límite de bcrypt.
- **Tokens de recuperación hasheados.** En la base se guarda el sha256 del token, con una hora de vida; el token en claro solo existe en el correo. El token de verificación vence a las 12 horas con un índice TTL de Mongo.
- **Sin enumeración de usuarios.** Registro, reenvío y recuperación responden lo mismo exista o no el email, y el login hace una comparación bcrypt de relleno cuando el email no existe, para que el tiempo de respuesta no delate cuentas registradas.
- **JWT.** El algoritmo HS256 se fija al firmar y al verificar, el token expira en una hora y en cada petición se comprueba que el usuario siga existiendo y verificado.
- **Entrada tipada en el login de la API.** Solo acepta texto, lo que evita inyección NoSQL del tipo `{"email": {"$ne": null}}`; hay un test para esto.
- **CSRF y sesiones.** Los formularios llevan un token CSRF guardado en la sesión, el cierre de sesión es por POST y la cookie es `httpOnly` y `sameSite=lax`. La redirección posterior al login solo acepta rutas internas.
- **Helmet y CSP estricta.** Leaflet se sirve desde `node_modules` en lugar de un CDN, así que scripts y estilos solo se permiten desde el propio servidor.
- **Límite de intentos** en login, en la autenticación de la API y en los envíos de correo.
- **Validaciones en Bicicleta.** El `code` es entero y único, y la ubicación debe ser una latitud y longitud válidas. Se quitó el índice `2dsphere` de `ubicacion`: guardaba `[latitud, longitud]` pero ese índice espera `[longitud, latitud]` y no se usaba.
- **Configuración centralizada** en `config/index.js`. En producción los secretos son obligatorios; en desarrollo se genera uno temporal y se avisa por consola.

## Problemas que aparecieron

- **`MongoStore.create is not a function`.** La versión 6 de `connect-mongo` exporta la clase con nombre. Hubo que cambiar `require('connect-mongo')` por `const { MongoStore } = require('connect-mongo')`. Los tests no lo detectaron porque en modo test las sesiones usan memoria en vez de MongoDB.
- **Mosaicos del mapa bloqueados (403).** OpenStreetMap exige la cabecera `Referer` y Helmet, por defecto, la elimina con `Referrer-Policy: no-referrer`. Se resolvió con `strict-origin-when-cross-origin`.
- **Después de iniciar sesión se mostraba JSON.** Al escribir `/bicicletas/datos` sin sesión, la app guardaba esa URL como destino y volvía allí tras el login. Esa ruta ya no se recuerda como destino.
- **El mapa dejaba de cargar con JWT.** El mapa llamaba a `/api/bicicletas`, que ahora exige token. Se movió a una ruta propia con sesión.

## Tests

```bash
npm test
```

44 tests con Jasmine. Cubren los modelos (hash, validaciones, índices únicos, vencimiento de tokens), la API (autenticación, JWT, CRUD, códigos de estado) y el flujo web completo: acceso sin sesión, login correcto e incorrecto, CSRF, registro, verificación por correo, recuperación de contraseña y cierre de sesión. Usan la base `testdb`, separada de `red_bicicletas`.
