const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const Schema = mongoose.Schema;

const validarEmail = function (email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
};

const usuarioSchema = new Schema({
  nombre: { type: String, trim: true, required: [true, 'El nombre es obligatorio'], maxlength: 60 },
  email: {
    type: String, trim: true, lowercase: true, unique: true,
    required: [true, 'El email es obligatorio'],
    validate: [validarEmail, 'Ingresa un email válido']
  },
  password: {
    type: String, required: [true, 'La contraseña es obligatoria'],
    minlength: [8, 'La contraseña debe tener al menos 8 caracteres'],
    maxlength: [72, 'La contraseña no puede superar 72 caracteres'] // límite de bcrypt
  },
  // Se guarda el HASH (sha256) del token de recuperación, nunca el token en claro.
  passwordResetToken: String,
  passwordResetTokenExpires: Date,
  verificado: { type: Boolean, default: false }
}, { timestamps: true });

// La validación de minlength corre sobre el texto plano; después se hashea al guardar.
// Solo se hashea si el password cambió, para no hashear un hash en cada save().
usuarioSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

usuarioSchema.methods.validPassword = function (password) {
  return bcrypt.compare(password, this.password);
};

// Genera un token de recuperación: devuelve el token en claro (va en el correo)
// y deja guardado su hash con 1 hora de vida.
usuarioSchema.methods.generarTokenRecuperacion = function () {
  const token = crypto.randomBytes(32).toString('hex');
  this.passwordResetToken = Usuario.hashToken(token);
  this.passwordResetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
  return token;
};

usuarioSchema.statics.hashToken = function (token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
};

usuarioSchema.statics.porTokenRecuperacion = function (token) {
  return this.findOne({
    passwordResetToken: this.hashToken(token),
    passwordResetTokenExpires: { $gt: new Date() }
  });
};

const Usuario = mongoose.model('Usuario', usuarioSchema);
module.exports = Usuario;
