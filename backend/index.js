const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();

const adminRoutes = require('./routes/adminRoutes');
const reportRoutes = require('./routes/reportRoutes');
const otpRoutes = require('./routes/otpRoutes');
const { supportsTransactions } = require('./utils/security');

const app = express();

// Trust single proxy hop (Render / reverse proxy) for accurate rate-limit IPs
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers (lightweight, zero extra dependency)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');
  next();
});

// Allowed origins: production Vercel frontend, local dev, and optional CORS_ORIGINS env list
const defaultOrigins = [
  'https://campusfind-frontend-one.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];
const envOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '100kb' }));

// Public health check endpoint
app.get('/api/status', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'API is running' : 'API running (database disconnected)',
    database: connected ? 'connected' : 'disconnected',
    transactions: connected ? supportsTransactions(mongoose) : false,
  });
});

// Guard database-backed API routes when MongoDB is disconnected
function requireDatabaseConnection(req, res, next) {
  if (req.path === '/login' || req.path === '/session') {
    return next();
  }
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      status: 'error',
      message: 'Service temporarily unavailable. Database connection is offline.',
    });
  }
  return next();
}

// Mount Routes
app.use('/api/admin', requireDatabaseConnection, adminRoutes);
app.use('/api/reports', requireDatabaseConnection, reportRoutes);
app.use('/api/otp', requireDatabaseConnection, otpRoutes);

// Catch-all 404 for unknown API endpoints
app.use('/api/*', (req, res) => {
  res.status(404).json({
    status: 'fail',
    message: 'API endpoint not found.',
  });
});

// Global error handler (handles malformed JSON, payload too large, unexpected errors cleanly)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      status: 'fail',
      message: 'Malformed JSON request body.',
    });
  }

  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({
      status: 'fail',
      message: 'Request payload is too large.',
    });
  }

  console.error('Unhandled server error:', err?.message || err);
  return res.status(500).json({
    status: 'error',
    message: 'An unexpected internal error occurred.',
  });
});

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campusfind';

/**
 * Connect to MongoDB safely
 */
async function connectDB() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log('MongoDB connected successfully');
    return true;
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    return false;
  }
}

if (require.main === module) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  });
}

module.exports = { app, connectDB };
