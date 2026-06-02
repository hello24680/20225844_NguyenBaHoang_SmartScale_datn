require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { prisma } = require('./config');
const { API_PREFIX } = require('./config/constants');
const routes = require('./routes');
const errorHandler = require('./middlewares/errorHandler');
const mqttPublisher = require('./lib/mqttPublisher');

const PORT = process.env.PORT || 6767;

// Create Express app
const app = express();

// Middlewares
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: false  // dùng Authorization header, không phải cookie
}));
// limit 5mb: avatar/cover gửi dưới dạng base64 trong JSON (mặc định 100kb → ảnh cover sẽ 413)
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Welcome route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Smart Scale IoT Backend API - Demo Version',
    version: '1.0.0',
    endpoints: {
      weights: `${API_PREFIX}/weights`,
      latestWeight: `${API_PREFIX}/weights/latest`,
      device: `${API_PREFIX}/device`,
    },
  });
});

// API routes
app.use(API_PREFIX, routes);

// Error handler (must be last)
app.use(errorHandler);

// Test kết nối database
const testDatabaseConnection = async () => {
  try {
    await prisma.$connect();
    console.log('Database connection successful');
  } catch (error) {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  }
};

// Start server
const startServer = async () => {
  try {
    // Test database
    await testDatabaseConnection();

    // Init MQTT publisher (publish-only, for admin REST → ESP32 cmd)
    mqttPublisher.init();

    // Start HTTP server
    app.listen(PORT, () => {
      console.log('');
      console.log('═══════════════════════════════════════════');
      console.log('Smart Scale Backend');
      console.log('═══════════════════════════════════════════');
      console.log(`Port: ${PORT}`);
      console.log(`API: http://localhost:${PORT}/api`);
      console.log(`Env: ${process.env.NODE_ENV || 'development'}`);
      console.log('═══════════════════════════════════════════');
      console.log('');
    });

  } catch (error) {
    console.error('[Server] Failed to start:', error);
    process.exit(1);
  }
};

startServer();
