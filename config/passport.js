const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const Usuario = require('../models/usuario');

// Hash de relleno: si el email no existe igual se hace una comparación bcrypt,
// para que el tiempo de respuesta no delate qué emails están registrados.
const HASH_RELLENO = bcrypt.hashSync('relleno-para-igualar-tiempos', 10);

passport.use(new LocalStrategy({ usernameField: 'email' }, async function (email, password, done) {
  try {
    const usuario = await Usuario.findOne({ email: String(email).trim().toLowerCase() });
    const passwordOk = usuario
      ? await usuario.validPassword(String(password))
      : (await bcrypt.compare(String(password), HASH_RELLENO), false);

    if (!usuario || !passwordOk) {
      return done(null, false, { message: 'Email o contraseña incorrectos.' });
    }
    if (!usuario.verificado) {
      return done(null, false, { message: 'Tu cuenta aún no está verificada. Revisa el correo de bienvenida.', noVerificado: true });
    }
    return done(null, usuario);
  } catch (err) {
    return done(err);
  }
}));

// Qué se guarda en la sesión: solo el id del usuario.
passport.serializeUser(function (usuario, done) {
  done(null, usuario.id);
});

// En cada request, con ese id se vuelve a cargar el usuario (queda en req.user).
passport.deserializeUser(function (id, done) {
  Usuario.findById(id).select('-password -passwordResetToken')
    .then(function (usuario) { done(null, usuario || false); })
    .catch(done);
});

module.exports = passport;
