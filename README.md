# WLDT Stream Flow

🚀 YouTube Live Streaming Scheduler with FFmpeg - **One-Command Installation**

![Version](https://img.shields.io/badge/version-2.1.0-blue)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## ✨ Features

- 📹 **Video Upload** - Direct upload or Google Drive integration
- 🎬 **FFmpeg RTMP Streaming** - Stream directly to YouTube
- ⏰ **Schedule Streams** - Set start/end time with auto-start
- 🔄 **Loop Videos** - Repeat video until end time
- 🗑️ **Auto Cleanup** - Delete videos after streaming
- ☁️ **Cloud Storage** - Cloudflare R2 integration (optional)
- 📊 **Real-time Dashboard** - Monitor streams via WebSocket
- 🔐 **Authentication** - JWT-based user management

## 🛠️ Tech Stack

**Backend:** Node.js, Express, MongoDB, FFmpeg  
**Frontend:** React, Vite  
**Storage:** Local + Cloudflare R2 (optional)

## ⚡ Quick Install (One Command)

### Ubuntu/Debian Server

```bash
# Step 1: Clone
git clone https://github.com/YOUR_USERNAME/wldt-stream-flow.git
cd wldt-stream-flow

# Step 2: Install dependencies
sudo bash install.sh

# Step 3: Configure (IMPORTANT!)
nano backend/.env
# Edit: JWT_SECRET, MONGODB_URI, RTMP_SERVER, etc.
# Save: Ctrl+X, Y, Enter

# Step 4: Start application
cd backend
pm2 start server.js --name wldt-backend
pm2 save
pm2 startup

# Step 5: Verify
pm2 list
pm2 logs wldt-backend

# Access: http://YOUR_SERVER_IP:5000
