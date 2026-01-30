require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');

const streamRoutes = require('./src/routes/streamRoutes');
const channelRoutes = require('./src/routes/channelRoutes');
const authRoutes = require('./src/routes/authRoutes');
const schedulerService = require('./src/services/schedulerService');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Global WebSocket
global.wss = wss;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static('uploads'));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000
})
    .then(() => {
        console.log('✅ MongoDB Connected');
        schedulerService.initScheduler();
    })
    .catch(err => console.error('❌ MongoDB Error:', err));

// WebSocket Connection
wss.on('connection', (ws) => {
    console.log('🔌 Client connected');

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            if (data.type === 'ping') {
                ws.send(JSON.stringify({ type: 'pong' }));
            }
        } catch (err) {
            console.error('WebSocket message error:', err);
        }
    });

    ws.on('close', () => {
        console.log('🔌 Client disconnected');
    });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/streams', streamRoutes);
app.use('/api/channels', channelRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        service: 'WLDT Stream Flow',
        version: '1.0.0',
        timestamp: new Date(),
        uptime: Math.floor(process.uptime())
    });
});

// Serve frontend
app.use(express.static('public'));

// 404 handler
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal Server Error'
    });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 WLDT Stream Flow running on port ${PORT}`);
    console.log(`📡 RTMP: ${process.env.RTMP_SERVER}`);
    console.log(`💻 Mode: ${process.env.NODE_ENV}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('⚠️  SIGTERM - shutting down');
    const ffmpegService = require('./src/services/ffmpegService');
    await ffmpegService.stopAllStreams();
    process.exit(0);
});
