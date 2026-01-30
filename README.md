# 🎬 WLDT STREAM FLOW

**Automatic Live Streaming Management System** - Schedule dan kelola live streaming 24/7 dengan auto-scheduler yang powerful.

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Node](https://img.shields.io/badge/node-%3E%3D20.0-brightgreen)

---

## ✨ Features

### Core Features
- 📅 **Auto Scheduling** - Jadwalkan stream secara otomatis berdasarkan waktu
- 🔄 **Loop Support** - Stream berulang tanpa henti (24/7)
- 📊 **Real-time Dashboard** - Monitor semua stream aktif secara real-time
- 🎥 **Multi-Format Support** - MP4, AVI, MKV, MOV, FLV, WMV, WEBM
- 🔐 **User Management** - System authentication & authorization
- 📱 **Responsive Design** - Desktop & Mobile friendly
- ⚡ **High Performance** - Optimized untuk VPS low-spec (2GB RAM)
- 🌐 **WebSocket Real-time** - Update status tanpa refresh

### Technical Features
- FFmpeg streaming engine
- RTMP server (Nginx)
- MongoDB database
- Node.js backend
- Pure HTML/CSS/JS frontend (no framework, super lightweight!)
- PM2 process management
- Auto-restart on crash
- Memory-optimized

---

## 📋 Requirements

### Minimum Requirements
- **OS**: Ubuntu 20.04+ / Debian 11+
- **CPU**: 1 vCPU
- **RAM**: 2GB
- **Storage**: 40GB
- **Network**: 100 Mbps
- **Access**: Root/sudo privileges

### Recommended Requirements
- **CPU**: 2+ vCPU
- **RAM**: 4GB+
- **Storage**: 100GB+
- **Network**: 1 Gbps

---

## 🚀 Quick Installation

### Method 1: Auto Install (Recommended)

```bash
# Clone repository
cd /var/www
sudo git clone https://github.com/YOUR_USERNAME/wldt-stream-flow.git
cd wldt-stream-flow

# Run installer
sudo chmod +x scripts/install.sh
sudo ./scripts/install.sh
