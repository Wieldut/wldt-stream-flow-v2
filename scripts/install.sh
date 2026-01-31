#!/bin/bash

echo "======================================================================"
echo "🚀 WLDT STREAM FLOW - Auto Installer"
echo "    Live Streaming Management System"
echo "======================================================================"
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo "⚠️  Please run as root (use sudo)"
    exit 1
fi

# Update system
echo "📦 [1/10] Updating system packages..."
apt update -qq

# Install Node.js 20.x
echo "📦 [2/10] Installing Node.js 20.x..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash - > /dev/null 2>&1
apt install -y nodejs -qq

# Verify Node.js
NODE_VERSION=$(node -v)
echo "   ✅ Node.js installed: $NODE_VERSION"

# Install FFmpeg
echo "📦 [3/10] Installing FFmpeg..."
apt install -y ffmpeg -qq
FFMPEG_VERSION=$(ffmpeg -version | head -n 1 | cut -d ' ' -f 3)
echo "   ✅ FFmpeg installed: $FFMPEG_VERSION"

# Install Nginx with RTMP
echo "📦 [4/10] Installing Nginx with RTMP module..."
apt install -y nginx libnginx-mod-rtmp -qq
echo "   ✅ Nginx with RTMP installed"

# Install MongoDB
echo "📦 [5/10] Installing MongoDB 7.0..."
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | gpg --dearmor -o /usr/share/keyrings/mongodb-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/mongodb-archive-keyring.gpg] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | tee /etc/apt/sources.list.d/mongodb-org-7.0.list > /dev/null
apt update -qq
apt install -y mongodb-org -qq

# Configure MongoDB for low RAM
echo "⚙️  [6/10] Configuring MongoDB (optimized for 2GB RAM)..."
cat >> /etc/mongod.conf << 'EOF'

# Low RAM optimization
storage:
  wiredTiger:
    engineConfig:
      cacheSizeGB: 0.5
EOF

systemctl start mongod
systemctl enable mongod > /dev/null 2>&1
echo "   ✅ MongoDB started and enabled"

# Install PM2
echo "📦 [7/10] Installing PM2 process manager..."
npm install -g pm2 > /dev/null 2>&1
echo "   ✅ PM2 installed"

# Configure Nginx
echo "⚙️  [8/10] Configuring Nginx RTMP Server..."
cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.backup

cat > /etc/nginx/nginx.conf << 'EOF'
user www-data;
worker_processes 1;
pid /run/nginx.pid;

events {
    worker_connections 512;
}

rtmp {
    server {
        listen 1935;
        chunk_size 4096;
        
        application live {
            live on;
            record off;
            
            # Security: only localhost can publish
            allow publish 127.0.0.1;
            deny publish all;
            
            # Anyone can play
            allow play all;
            
            # HLS settings
            hls on;
            hls_path /tmp/hls;
            hls_fragment 3;
            hls_playlist_length 60;
        }
    }
}

http {
    sendfile on;
    tcp_nopush on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    
    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log;
    
    gzip on;
    gzip_vary on;
    gzip_comp_level 6;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript;
    
    server {
        listen 80;
        server_name _;
        
        # HLS stream endpoint
        location /hls {
            types {
                application/vnd.apple.mpegurl m3u8;
                video/mp2t ts;
            }
            root /tmp;
            add_header Cache-Control no-cache;
            add_header Access-Control-Allow-Origin *;
        }
        
        # API proxy to Node.js backend
        location /api {
            proxy_pass http://localhost:5000;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_cache_bypass $http_upgrade;
        }
        
        # Frontend static files
        location / {
            proxy_pass http://localhost:5000;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }
    }
}
EOF

# Create HLS directory
mkdir -p /tmp/hls
chown -R www-data:www-data /tmp/hls

# Test and restart Nginx
nginx -t
if [ $? -eq 0 ]; then
    systemctl restart nginx
    systemctl enable nginx > /dev/null 2>&1
    echo "   ✅ Nginx configured and restarted"
else
    echo "   ❌ Nginx configuration error"
    exit 1
fi

# Add swap memory (2GB)
echo "💾 [9/10] Adding 2GB swap memory..."
if [ ! -f /swapfile ]; then
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile > /dev/null 2>&1
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
    echo "   ✅ Swap memory added (2GB)"
else
    echo "   ℹ️  Swap already exists"
fi

# Setup application
echo "🔧 [10/10] Setting up WLDT Stream Flow application..."
cd /var/www/wldt-stream-flow/backend

# Copy .env
if [ ! -f .env ]; then
    cp .env.example .env
    echo "   ✅ .env file created"
fi

# Install dependencies
echo "   📦 Installing Node.js dependencies (this may take a few minutes)..."
npm install --production > /dev/null 2>&1
echo "   ✅ Dependencies installed"

# Create admin user
echo "   👤 Creating default admin user..."
node << 'EOJS'
const mongoose = require('mongoose');
const User = require('./src/models/User');

mongoose.connect('mongodb://localhost:27017/wldt_stream_flow')
  .then(async () => {
    const exists = await User.findOne({ email: 'admin@wldt.com' });
    if (!exists) {
      const admin = new User({
        username: 'admin',
        email: 'admin@wldt.com',
        password: 'admin123',
        role: 'admin'
      });
      await admin.save();
      console.log('   ✅ Admin user created');
    } else {
      console.log('   ℹ️  Admin user already exists');
    }
    process.exit(0);
  })
  .catch(err => {
    console.error('   ❌ Database error:', err);
    process.exit(1);
  });
EOJS

# Start application with PM2
echo "   🚀 Starting application with PM2..."
pm2 delete wldt-backend > /dev/null 2>&1
pm2 start server.js --name wldt-backend --max-memory-restart 800M > /dev/null 2>&1
pm2 save > /dev/null 2>&1
pm2 startup > /dev/null 2>&1

# Get server IP
SERVER_IP=$(hostname -I | awk '{print $1}')

echo ""
echo "======================================================================"
echo "✅ INSTALLATION COMPLETE!"
echo "======================================================================"
echo ""
echo "📋 System Information:"
echo "   • Server IP: $SERVER_IP"
echo "   • Node.js: $NODE_VERSION"
echo "   • FFmpeg: $FFMPEG_VERSION"
echo "   • MongoDB: Running"
echo "   • Nginx: Running"
echo ""
echo "🌐 Access URLs:"
echo "   • Web Interface: http://$SERVER_IP"
echo "   • API Health: http://$SERVER_IP/api/health"
echo "   • HLS Streams: http://$SERVER_IP/hls/"
echo ""
echo "👤 Default Login:"
echo "   • Email: admin@wldt.com"
echo "   • Password: admin123"
echo ""
echo "⚠️  IMPORTANT: Change default password after first login!"
echo ""
echo "🔧 Useful Commands:"
echo "   • pm2 logs wldt-backend       - View application logs"
echo "   • pm2 restart wldt-backend    - Restart application"
echo "   • pm2 stop wldt-backend       - Stop application"
echo "   • pm2 monit                   - Monitor resources"
echo "   • systemctl status nginx      - Check Nginx status"
echo "   • systemctl status mongod     - Check MongoDB status"
echo ""
echo "📚 Documentation: Check README.md"
echo "🐛 Issues: Report on GitHub"
echo ""
echo "======================================================================"
echo "🎉 Enjoy streaming with WLDT Stream Flow!"
echo "======================================================================"
