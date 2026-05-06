require('dotenv').config();
const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');

const { Log }            = require('./logging_middleware');
const vehicleRoutes      = require('./vehicle_maintence_scheduler/vehicleRoutes');
const notificationRoutes = require('./notification_app_be/notificationRoutes');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ───────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Request logging middleware ──────────────────────────────────────────
app.use((req, res, next) => {
  Log('backend', 'info', 'server', `${req.method} ${req.originalUrl} — incoming request`);
  next();
});

// ── Routes ──────────────────────────────────────────────────────────────
app.use('/api/vehicles',      vehicleRoutes);
app.use('/api/notifications', notificationRoutes);

// ── Health check ────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  Log('backend', 'info', 'server', 'Health check endpoint hit');
  res.json({
    service: 'Vehicle Maintenance Scheduler + Campus Notifications',
    status:  'running',
    endpoints: {
      schedule:      'GET  /api/vehicles/schedule',
      notifications: 'GET  /api/notifications/all?page=1&limit=20',
      priority:      'GET  /api/notifications/priority',
      massSend:      'POST /api/notifications/mass-send',
    },
  });
});

// ── Global error handler ────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  Log('backend', 'fatal', 'server', `Unhandled error on ${req.method} ${req.originalUrl}: ${err.message}`);
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, error: 'Internal Server Error' });
});

// ── MongoDB connection & server start ───────────────────────────────────
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    Log('backend', 'info', 'db', 'MongoDB connected successfully');
    console.log('✅  MongoDB connected');
    app.listen(PORT, () => {
      Log('backend', 'info', 'server', `Server started and listening on port ${PORT}`);
      console.log(`🚀  Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    Log('backend', 'fatal', 'db', `Critical database connection failure: ${err.message}`);
    console.error('❌  MongoDB connection failed:', err.message);
    process.exit(1);
  });
