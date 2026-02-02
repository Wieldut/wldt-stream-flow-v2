
#!/bin/bash

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  WLDT STREAM FLOW - ONE-COMMAND INSTALLER"
echo "  YouTube Live Streaming Scheduler with FFmpeg"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo "⚠️  Please run as root: sudo bash install.sh"
    exit 1
fi

echo "🚀 Starting installation..."
echo ""

# 1. Update system
echo "📦 [1/8] Updating system packages..."
apt update -qq

# 2. Install Node.js
if ! command -v node &> /dev/null; then
    echo "📦 [2/8] Installing Node.js 18..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    apt install -y nodejs
else
    echo "✅ [2/8] Node.js already installed: $(node --version)"
fi

# 3. Install FFmpeg
if ! command -v ffmpeg &> /dev/null; then
    echo "📦 [3/8] Installing FFmpeg..."
    apt install -y ffmpeg
else
    echo "✅ [3/8] FFmpeg already installed: $(ffmpeg -version | head -1)"
fi

# 4. Install MongoDB
if ! systemctl is-active --quiet mongodb; then
    echo "📦 [4/8] Installing MongoDB..."
    apt install -y mongodb
    systemctl start mongodb
    systemctl enable mongodb
else
    echo "✅ [4/8] MongoDB already running"
fi

# 5. Install PM2
if ! command -v pm2 &> /dev/null; then
    echo "📦 [5/8] Installing PM2..."
    npm install -g pm2
else
    echo "✅ [5/8] PM2 already installed: $(pm2 --version)"
fi

# 6. Install Backend Dependencies
echo "📦 [6/8] Installing backend dependencies..."
cd backend
npm install --silent

# 7. Setup Backend Environment
if [ ! -f .env ]; then
    echo "📝 [7/8] Creating backend .env file..."
    cp .env.example .env
    echo "⚠️  IMPORTANT: Edit backend/.env with your settings!"
else
    echo "✅ [7/8] Backend .env already exists"
fi

# 8. Create uploads directory
echo "📁 [7/8] Creating uploads directory..."
mkdir -p uploads
chmod 755 uploads

# 9. Install Frontend Dependencies
echo "📦 [8/8] Installing frontend dependencies..."
cd ../frontend
npm install --silent

# 10. Setup Frontend Environment
if [ ! -f .env ]; then
    echo "📝 [8/8] Creating frontend .env file..."
    cp .env.example .env
    echo "⚠️  IMPORTANT: Edit frontend/.env with your server IP!"
else
    echo "✅ [8/8] Frontend .env already exists"
fi

cd ..

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Installation Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📝 NEXT STEPS:"
echo ""
echo "1. Edit configuration:"
echo "   nano backend/.env"
echo ""
echo "2. Start the application:"
echo "   cd backend"
echo "   pm2 start server.js --name wldt-backend"
echo "   pm2 save"
echo "   pm2 startup"
echo ""
echo "3. Check status:"
echo "   pm2 list"
echo "   pm2 logs wldt-backend"
echo ""
echo "🌐 Access your application:"
echo "   http://YOUR_SERVER_IP:5000"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
