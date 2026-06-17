const express = require('express');
const { Pool } = require('pg');
const speakeasy = require('speakeasy');
const qrcode = require('qrcode');

const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: 5432,
  ssl: { rejectUnauthorized: false }
});

const path = require('path');
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (username === 'admin' && password === 'CruzAzul2026') {
    const secret = speakeasy.generateSecret({ name: `CruzAzul-ERP (${username})` });
    qrcode.toDataURL(secret.otpauth_url, (err, data_url) => {
      res.json({
        message: "Paso 1 correcto. Escanea el QR.",
        qrCode: data_url,
        secret: secret.base32
      });
    });
  } else {
    res.status(401).json({ error: "Credenciales inválidas" });
  }
});

app.post('/api/auth/verify-mfa', (req, res) => {
  const { token, secret } = req.body;
  const verified = speakeasy.totp.verify({ secret, encoding: 'base32', token, window: 1 });
  
  if (verified) {
    res.json({ message: "Autenticación exitosa. Bienvenido al ERP." });
  } else {
    res.status(400).json({ error: "Código MFA incorrecto." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor corriendo en puerto ${PORT}`));
