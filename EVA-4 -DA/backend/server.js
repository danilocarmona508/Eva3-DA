require('dotenv').config();
const express = require('express');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const speakeasy = require('speakeasy'); // Librería 100% a prueba de fallos
const qrcode = require('qrcode');
const app = express();

app.use(express.json());

// Conexión a Base de Datos
const pool = new Pool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: 'cruz_azul_erp',
    port: 5432,
});

// Usuario simulado con nueva librería MFA (Generación segura sin espacios)
const mockSecret = speakeasy.generateSecret({ length: 20 });
const otpAuthUrl = speakeasy.otpauthURL({
    secret: mockSecret.base32,
    label: 'ERP_CruzAzul', // ¡Sin espacios para que no falle el QR!
    encoding: 'base32'
});

const mockUser = {
    username: 'admin',
    password: '1234',
    mfaSecret: mockSecret.base32,
    otpauth_url: otpAuthUrl
};

// INTERFAZ VISUAL
app.get('/', (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <title>ERP Cruz Azul - Acceso Seguro</title>
        <script src="https://cdn.tailwindcss.com"></script>
    </head>
    <body class="bg-blue-50 flex items-center justify-center h-screen">
        <div id="app" class="bg-white p-8 rounded-lg shadow-xl w-96 text-center">
            <h1 class="text-2xl font-bold text-blue-700 mb-6">⚕️ ERP Cruz Azul</h1>
            
            <div id="loginSection">
                <p class="text-gray-600 mb-4">Ingrese sus credenciales</p>
                <input type="text" id="user" placeholder="Usuario (admin)" class="w-full mb-3 p-2 border rounded">
                <input type="password" id="pass" placeholder="Contraseña (1234)" class="w-full mb-4 p-2 border rounded">
                <button onclick="login()" class="w-full bg-blue-600 text-white font-bold py-2 px-4 rounded hover:bg-blue-700">Ingresar</button>
                <p id="msg" class="text-red-500 text-sm mt-3"></p>
            </div>

            <div id="mfaSection" class="hidden">
                <p class="text-gray-800 font-bold mb-2">Autenticación Multifactor (MFA)</p>
                <p class="text-sm text-gray-600 mb-4">Escanee el código QR con su App</p>
                
                <img id="qrImage" src="" alt="Código QR MFA" class="mx-auto mb-4 border p-2 rounded shadow-sm w-48 h-48">
                
                <input type="text" id="mfaCode" placeholder="000000" maxlength="6" class="w-full mb-4 p-2 border rounded text-center text-2xl tracking-widest font-mono">
                <button onclick="verifyMfa()" class="w-full bg-green-600 text-white font-bold py-2 px-4 rounded hover:bg-green-700">Verificar Token</button>
                <p id="mfaMsg" class="text-red-500 text-sm mt-3"></p>
            </div>

            <div id="dashboardSection" class="hidden">
                <div class="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 mb-4 text-left">
                    <p class="font-bold">Acceso Concedido</p>
                    <p class="text-sm font-bold" id="dbStatus">Verificando conexión a BD...</p>
                </div>
                <button onclick="logout()" class="w-full bg-red-500 text-white font-bold py-2 px-4 rounded hover:bg-red-600">Cerrar Sesión</button>
            </div>
        </div>

        <script>
            let jwtToken = null;

            async function login() {
                const user = document.getElementById('user').value;
                const pass = document.getElementById('pass').value;
                document.getElementById('msg').innerText = "Validando...";
                
                try {
                    const res = await fetch('/api/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username: user, password: pass })
                    });
                    
                    if (res.ok) {
                        const data = await res.json();
                        document.getElementById('qrImage').src = data.qrCode;
                        document.getElementById('loginSection').classList.add('hidden');
                        document.getElementById('mfaSection').classList.remove('hidden');
                    } else {
                        document.getElementById('msg').innerText = "Error de credenciales o servidor.";
                    }
                } catch(e) {
                    document.getElementById('msg').innerText = "Fallo de conexión. Servidor reiniciando...";
                }
            }

            async function verifyMfa() {
                const code = document.getElementById('mfaCode').value;
                document.getElementById('mfaMsg').innerText = "Verificando token...";
                
                const res = await fetch('/api/mfa', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ codigo: code })
                });
                
                if (res.ok) {
                    const data = await res.json();
                    jwtToken = data.token;
                    document.getElementById('mfaSection').classList.add('hidden');
                    document.getElementById('dashboardSection').classList.remove('hidden');
                    loadDashboard();
                } else {
                    document.getElementById('mfaMsg').innerText = "Código incorrecto.";
                }
            }

            async function loadDashboard() {
                const res = await fetch('/api/dashboard', {
                    headers: { 'Authorization': 'Bearer ' + jwtToken }
                });
                const data = await res.json();
                if (res.ok) {
                    document.getElementById('dbStatus').innerText = "BD Conectada: " + data.mensaje;
                } else {
                    document.getElementById('dbStatus').innerText = "Error BD: " + data.error;
                }
            }

            function logout() {
                location.reload();
            }
        </script>
    </body>
    </html>
    `);
});

// Rutas Backend Actualizadas
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    
    if (username === mockUser.username && password === mockUser.password) {
        try {
            const qrImage = await qrcode.toDataURL(mockUser.otpauth_url);
            res.json({ mensaje: "OK", qrCode: qrImage });
        } catch (err) {
            console.error("Error QR:", err);
            res.status(500).json({ error: "Fallo QR interno" });
        }
    } else {
        res.status(401).json({ error: "Malo" });
    }
});

app.post('/api/mfa', (req, res) => {
    const { codigo } = req.body;
    
    const isValid = speakeasy.totp.verify({
        secret: mockUser.mfaSecret,
        encoding: 'base32',
        token: codigo
    });
    
    if (isValid) {
        const token = jwt.sign({ userId: 1 }, process.env.JWT_SECRET || 'secreto_inacap', { expiresIn: '1h' });
        res.json({ token: token });
    } else {
        res.status(401).json({ error: "Mal codigo" });
    }
});

app.get('/api/dashboard', (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: "Sin Token" });

    jwt.verify(token, process.env.JWT_SECRET || 'secreto_inacap', async (err, user) => {
        if (err) return res.status(403).json({ error: "Token malo" });
        try {
            await pool.query('SELECT NOW()');
            res.json({ mensaje: "¡Conectado a PostgreSQL en EC2 IaaS!" });
        } catch (error) {
            res.status(500).json({ error: "Fallo DB" });
        }
    });
});

app.get('/health', (req, res) => {
    res.status(200).send("OK");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log('Servidor visual ERP Cruz Azul corriendo en puerto ' + PORT);
});