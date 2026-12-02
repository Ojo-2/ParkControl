/**
 * index.js
 * Punto de entrada del servidor HTTP ParkControl.
 * Levanta Express con middlewares globales y registra todos los routers.
 */

import express from 'express';
import cors    from 'cors';

import routerEstancias      from './routes/estancias.js';
import routerInfraestructura from './routes/infraestructura.js';
import routerAutenticacion  from './routes/autenticacion.js';
import routerUsuarios       from './routes/usuarios.js';
import routerTarifas        from './routes/tarifas.js';
import routerReportes       from './routes/reportes.js';
import routerSuscripciones  from './routes/suscripciones.js';

const app  = express();
const PORT = process.env.PORT || 3001;

// ---------------------------------------------------------------------------
// CORS — en producción los orígenes válidos llegan en ORIGENES_PERMITIDOS
// (lista separada por comas, p.ej. "https://parkcontrol.vercel.app").
// En desarrollo se aceptan siempre los orígenes locales de Vite.
// ---------------------------------------------------------------------------
const ORIGENES_DESARROLLO = [
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
];

const origenesPermitidos = [
  ...ORIGENES_DESARROLLO,
  ...(process.env.ORIGENES_PERMITIDOS ?? '')
    .split(',')
    .map((origen) => origen.trim())
    .filter(Boolean),
];

app.use(cors({ origin: origenesPermitidos }));

// ---------------------------------------------------------------------------
// Middlewares globales
// ---------------------------------------------------------------------------
app.use(express.json());

// ---------------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------------
app.use('/api/estancias',       routerEstancias);
app.use('/api/infraestructura', routerInfraestructura);
app.use('/api/autenticacion',   routerAutenticacion);
app.use('/api/usuarios',        routerUsuarios);
app.use('/api/tarifas',         routerTarifas);
app.use('/api/reportes',        routerReportes);
app.use('/api/suscripciones',   routerSuscripciones);

// Health-check básico
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, servicio: 'ParkControl API', version: '2.0.0' });
});

// Handler 404 genérico
app.use((_req, res) => {
  res.status(404).json({ ok: false, mensaje: 'Ruta no encontrada' });
});

// Handler de errores no capturados
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[ERROR no manejado]', err);
  res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
});

// ---------------------------------------------------------------------------
// Iniciar servidor
// ---------------------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`\n  🅿️  Servidor ParkControl corriendo en http://localhost:${PORT}`);
  console.log(`  📋 Health check: http://localhost:${PORT}/api/health\n`);
});

export default app;
