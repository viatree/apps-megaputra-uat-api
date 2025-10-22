require('dotenv').config();

const express = require('express');
const path = require('path');
const cors = require('cors');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/users.routes');
const divisionRoutes = require('./routes/divisions.routes');
const positionRoutes = require('./routes/position.route');
const employmentStatusesRoutes = require('./routes/employment-statuses.route');
const workorderRoutes = require('./routes/workorders.routes');
const draftRoutes = require('./routes/draft.routes');
const patrolRoutes = require('./routes/patrol.routes');
const debugRoutes = require('./routes/debug.routes');
const lookupsRouter = require('./routes/lookups.route');
const technicianRoutes = require('./routes/technician.routes');
const notificationRoutes = require('./routes/notifications.routes');
const machineRoutes = require('./routes/machine.routes');
const fileRoutes = require('./routes/files.routes');

const app = express();

const { APP_BASE_URL, CORS_ORIGINS } = process.env;
if (!APP_BASE_URL && !CORS_ORIGINS) {
  throw new Error('APP_BASE_URL atau CORS_ORIGINS harus di-set di .env');
}
const ORIGINS = (CORS_ORIGINS
  ? CORS_ORIGINS.split(',').map(s => s.trim()).filter(Boolean)
  : [new URL(APP_BASE_URL).origin]);
const ALLOWED_HEADERS = ['Content-Type','Authorization','X-Device-Id'];

const corsOptions = {
  origin: ORIGINS,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ALLOWED_HEADERS,
  credentials: false,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use((req, res, next) => {
  const o = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS.join(', '));
  if (o && ORIGINS.includes(o)) res.setHeader('Access-Control-Allow-Origin', o);
  else res.setHeader('Access-Control-Allow-Origin', ORIGINS[0]);
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

let filesController;
try { filesController = require('./src/controllers/files.controller'); }
catch (e) {
  console.error('files.controller tidak ditemukan:', e.message);
}
if (filesController && typeof filesController.streamByRel === 'function') {
  app.get('/api/files/*', filesController.streamByRel);
}
app.use(fileRoutes);
app.use('/__debug', debugRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/divisions', divisionRoutes);
app.use('/api/positions', positionRoutes);
app.use('/api/employment-statuses', employmentStatusesRoutes);
app.use('/api/workorders', workorderRoutes);
app.use('/api/drafts', draftRoutes);
app.use('/api/patrol', patrolRoutes);
app.use('/api/patrols', patrolRoutes.routerPlural);
app.use('/api/users/lookups', lookupsRouter);
app.use('/api/technicians', technicianRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/machines', machineRoutes);

app.get('/api/health', (_, res) => res.json({ ok: true }));

const SHOW_ERROR_DETAIL = process.env.DEBUG_UPLOAD_ERRORS === '1';
app.use((err, _req, res, _next) => {
  console.error('UNCAUGHT_APP_ERR:', err && err.stack || err);
  if (SHOW_ERROR_DETAIL) {
    res.status(500).json({ error: err?.message || 'Internal error', stack: String(err?.stack || '') });
  } else {
    res.status(500).json({ error: 'Internal error' });
  }
});

app.use((req, res) => res.status(404).json({ error: 'Not Found' }));

module.exports = app;
