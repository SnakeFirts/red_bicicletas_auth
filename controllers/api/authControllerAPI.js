const jwt = require('jsonwebtoken');
const config = require('../../config');
const Usuario = require('../../models/usuario');

// POST /api/auth/authenticate  { email, password }  ->  { token }
exports.authenticate = async function (req, res) {
  const { email, password } = req.body || {};
  // Solo strings: evita inyección NoSQL del tipo {"email": {"$ne": null}}.
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ status: 'error', message: 'email y password son obligatorios (texto).' });
  }
  try {
    const usuario = await Usuario.findOne({ email: email.trim().toLowerCase() });
    if (!usuario || !(await usuario.validPassword(password))) {
      return res.status(401).json({ status: 'error', message: 'Credenciales inválidas.' });
    }
    if (!usuario.verificado) {
      return res.status(403).json({ status: 'error', message: 'Cuenta no verificada. Revisa tu correo.' });
    }
    const token = jwt.sign({ sub: usuario.id }, config.jwtSecret, {
      algorithm: 'HS256', expiresIn: config.jwtExpiraSegundos
    });
    res.status(200).json({
      status: 'success',
      token,
      expiresIn: config.jwtExpiraSegundos,
      usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email }
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: 'Error interno.' });
  }
};
