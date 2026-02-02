const axios = require('axios');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

class GoogleDriveService {
    constructor() {
        this.apiKey = process.env.GOOGLE_DRIVE_API_KEY;
    }

    isEnabled() {
        return true;
    }

    extractFileId(url) {
        const patterns = [
            /\/file\/d\/([a-zA-Z0-9_-]+)/,
            /id=([a-zA-Z0-9_-]+)/,
            /\/open\?id=([a-zA-Z0-9_-]+)/
        ];

        for (const pattern of patterns) {
            const match = url.match(pattern);
            if (match) return match[1];
        }

        return null;
    }


    async downloadFile(driveUrl, destinationFolder = 'uploads') {
        try {
            const fileId = this.extractFileId(driveUrl);
            if (!fileId) {
                throw new Error('Invalid Google Drive URL');
            }

            console.log('📥 Downloading from Google Drive...');
            console.log('🔑 File ID:', fileId);

            const fileName = 'gdrive-' + crypto.randomBytes(8).toString('hex') + '.mp4';
            const filePath = path.join(destinationFolder, fileName);

            console.log('📂 Downloading to:', filePath);

            // Step 1: Initial request to check for confirmation
            const initialUrl = 'https://drive.google.com/uc?export=download&id=' + fileId;

            const checkResponse = await axios({
                method: 'GET',
                url: initialUrl,
                maxRedirects: 5,
                validateStatus: () => true
            });

            let finalUrl = initialUrl;

            // Check if response is HTML (virus scan warning)
            if (checkResponse.headers['content-type'] &&
                checkResponse.headers['content-type'].includes('text/html')) {

                console.log('⚠️  Large file detected, using confirmation bypass...');

                // Use confirmation parameter for large files
                finalUrl = 'https://drive.usercontent.google.com/download?id=' + fileId + '&export=download&confirm=t';
            }

            console.log('⬇️  Starting download...');

            const writer = fs.createWriteStream(filePath);

            const response = await axios({
                method: 'GET',
                url: finalUrl,
                responseType: 'stream',
                maxRedirects: 5,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });

            const totalSize = parseInt(response.headers['content-length'] || '0');
            console.log('📦 File size:', (totalSize / 1024 / 1024).toFixed(2), 'MB');

            response.data.pipe(writer);

            return new Promise((resolve, reject) => {
                let downloadedBytes = 0;
                let lastLogBytes = 0;
                let lastLogTime = Date.now();

                response.data.on('data', (chunk) => {
                    downloadedBytes += chunk.length;

                    const now = Date.now();

                    // Log every 10MB or every 5 seconds
                    if (downloadedBytes - lastLogBytes >= 10 * 1024 * 1024 || now - lastLogTime >= 5000) {
                        const mb = (downloadedBytes / 1024 / 1024).toFixed(2);
                        const percent = totalSize > 0 ? ((downloadedBytes / totalSize) * 100).toFixed(1) : '?';
                        const speed = ((downloadedBytes - lastLogBytes) / 1024 / ((now - lastLogTime) / 1000)).toFixed(2);

                        console.log('⬇️  Downloaded:', mb, 'MB', '(' + percent + '%)', '- Speed:', speed, 'KB/s');

                        lastLogBytes = downloadedBytes;
                        lastLogTime = now;
                    }
                });

                writer.on('finish', () => {
                    const stats = fs.statSync(filePath);

                    console.log('📦 Final size:', (stats.size / 1024 / 1024).toFixed(2), 'MB');

                    // Check if file is too small (HTML error page)
                    if (stats.size < 100000) {
                        const buffer = fs.readFileSync(filePath, { start: 0, end: Math.min(1000, stats.size) });
                        const preview = buffer.toString('utf8', 0, Math.min(200, buffer.length));

                        fs.unlinkSync(filePath);

                        if (preview.includes('<!DOCTYPE') || preview.includes('<html')) {
                            reject(new Error('Downloaded HTML error page instead of video'));
                            return;
                        }

                        reject(new Error('File too small (' + (stats.size / 1024).toFixed(2) + ' KB)'));
                        return;
                    }

                    console.log('✅ Download complete:', fileName);

                    resolve({
                        success: true,
                        filePath: filePath,
                        fileName: fileName,
                        fileSize: stats.size,
                        originalName: fileName
                    });
                });

                writer.on('error', (err) => {
                    console.error('❌ Download error:', err);
                    if (fs.existsSync(filePath)) {
                        fs.unlinkSync(filePath);
                    }
                    reject(err);
                });
            });

        } catch (error) {
            console.error('❌ Google Drive error:', error.message);
            throw new Error('Download failed: ' + error.message);
        }
    }
}

module.exports = new GoogleDriveService();
