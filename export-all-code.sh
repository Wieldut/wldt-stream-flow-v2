#!/bin/bash

OUTPUT=~/wldt-all-code.txt
cd /var/www/wldt-stream-flow

echo "🔗 WLDT STREAM FLOW - ALL CODE EXPORT" > $OUTPUT
echo "📅 Generated: $(date)" >> $OUTPUT
echo "📍 Server: 202.10.34.59" >> $OUTPUT
echo "" >> $OUTPUT

# Function to add file
add_file() {
    if [ -f "$1" ]; then
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" >> $OUTPUT
        echo "📄 FILE: $1" >> $OUTPUT
        echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" >> $OUTPUT
        cat "$1" >> $OUTPUT
        echo -e "\n\n" >> $OUTPUT
    fi
}

echo "Exporting backend code..."

# Backend Models
add_file "backend/src/models/Stream.js"
add_file "backend/src/models/User.js"

# Backend Controllers
add_file "backend/src/controllers/authController.js"
add_file "backend/src/controllers/streamController.js"

# Backend Services
add_file "backend/src/services/ffmpegService.js"
add_file "backend/src/services/googleDriveService.js"
add_file "backend/src/services/r2Service.js"

# Backend Routes
add_file "backend/src/routes/authRoutes.js"
add_file "backend/src/routes/streamRoutes.js"

# Backend Config
add_file "backend/src/config/database.js"
add_file "backend/src/middleware/auth.js"

# Backend Main
add_file "backend/src/server.js"

# Package files
add_file "backend/package.json"

echo "✅ Export complete!"
echo "📄 File saved: $OUTPUT"
echo "📊 Total lines: $(wc -l < $OUTPUT)"
