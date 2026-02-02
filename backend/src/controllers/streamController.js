const Stream = require('../models/Stream');
const ffmpegService = require('../services/ffmpegService');
const googleDriveService = require('../services/googleDriveService');
const crypto = require('crypto');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
const r2Service = require('../services/r2Service');

const generateStreamKey = () => crypto.randomBytes(12).toString('hex');

const getVideoDuration = (filePath) => {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(filePath, (err, metadata) => {
            if (err) reject(err);
            else resolve(metadata.format.duration);
        });
    });
};

//CREATE STREAM BARU

exports.createStream = async (req, res) => {
    try {
        const { title, startTime, endTime, isLooping, channelId, streamKey, rtmpUrl, googleDriveUrl } = req.body;

        if (!streamKey || streamKey.trim() === '') {
            return res.status(400).json({ success: false, message: 'YouTube Stream Key required' });
        }

        let videoFile = null;
        let isFromGoogleDrive = false;

        // CASE 1: Google Drive URL
        if (googleDriveUrl && googleDriveUrl.trim() !== '') {
            console.log('📥 Downloading from Google Drive...');
            console.log('🔗 URL:', googleDriveUrl);

            try {
                const downloadResult = await googleDriveService.downloadFile(googleDriveUrl);

                videoFile = {
                    path: downloadResult.filePath,
                    originalname: downloadResult.fileName,
                    filename: downloadResult.fileName,
                    size: downloadResult.fileSize
                };

                isFromGoogleDrive = true;
                console.log('✅ Google Drive download complete');

            } catch (error) {
                return res.status(400).json({
                    success: false,
                    message: `Google Drive download failed: ${error.message}`
                });
            }
        }
        // CASE 2: Direct file upload
        else if (req.file) {
            videoFile = req.file;
            console.log('📁 Using uploaded file');
        }
        // CASE 3: No video source
        else {
            return res.status(400).json({
                success: false,
                message: 'Please provide either video file or Google Drive URL'
            });
        }

        console.log('📹 Processing video...');
        console.log('📁 File:', videoFile.originalname, '|', (videoFile.size / 1024 / 1024).toFixed(2), 'MB');

        // Get duration
        const duration = await getVideoDuration(videoFile.path);

        let videoUrl = videoFile.path;
        let r2Key = null;

        // Upload to R2 if enabled
        if (r2Service.isEnabled()) {
            console.log('☁️  R2 enabled, uploading to Cloudflare R2...');

            try {
                const r2Upload = await r2Service.uploadFile(videoFile.path, videoFile.filename);

                if (r2Upload.success) {
                    videoUrl = r2Upload.url;
                    r2Key = r2Upload.key;
                    console.log('✅ Video uploaded to R2 successfully');

                    // Delete local file after R2 upload (only for Google Drive downloads)
                    if (isFromGoogleDrive && fs.existsSync(videoFile.path)) {
                        fs.unlinkSync(videoFile.path);
                        console.log('🗑️  Local temp file deleted');
                    }
                }
            } catch (r2Error) {
                console.error('❌ R2 upload error:', r2Error.message);
                console.log('📁 Fallback to local storage');
            }
        } else {
            console.log('📁 R2 disabled, using local storage');
        }

        const finalRtmpUrl = rtmpUrl || 'rtmp://a.rtmp.youtube.com/live2';

        const stream = new Stream({
            title,
            fileName: videoFile.originalname,
            filePath: videoUrl,
            r2Key: r2Key,
            fileSize: videoFile.size,
            duration: Math.floor(duration),
            streamKey: streamKey.trim(),
            channelId: channelId || null,
            startTime: new Date(startTime),
            endTime: new Date(endTime),
            isLooping: isLooping === 'true',
            status: 'scheduled',
            streamUrl: `${finalRtmpUrl}/${streamKey.trim()}`,
            createdBy: req.userId
        });

        await stream.save();

        console.log('✅ Stream created:', stream._id);

        res.status(201).json({
            success: true,
            message: 'Stream scheduled successfully',
            data: stream
        });

    } catch (error) {
        console.error('❌ Error creating stream:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getAllStreams = async (req, res) => {
    try {
        const { status, channelId } = req.query;

        let query = {};
        if (status) query.status = status;
        if (channelId) query.channelId = channelId;

        const streams = await Stream.find(query)
            .populate('channelId', 'name')
            .sort({ startTime: -1 })
            .lean();

        res.json({ success: true, data: streams });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getStream = async (req, res) => {
    try {
        const stream = await Stream.findById(req.params.id).populate('channelId', 'name').lean();

        if (!stream) {
            return res.status(404).json({ success: false, message: 'Stream not found' });
        }

        res.json({ success: true, data: stream });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateStream = async (req, res) => {
    try {
        const { title, startTime, endTime, isLooping } = req.body;
        const stream = await Stream.findById(req.params.id);

        if (!stream) {
            return res.status(404).json({ success: false, message: 'Stream not found' });
        }

        if (stream.status === 'running') {
            return res.status(400).json({ success: false, message: 'Cannot update running stream' });
        }

        if (title) stream.title = title;
        if (startTime) stream.startTime = new Date(startTime);
        if (endTime) stream.endTime = new Date(endTime);
        if (isLooping !== undefined) stream.isLooping = isLooping;

        await stream.save();

        res.json({ success: true, message: 'Stream updated', data: stream });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// Delete Stream
exports.deleteStream = async (req, res) => {
    try {
        const streamId = req.params.id;

        console.log('🗑️  Delete request for stream:', streamId);

        // Find stream
        const stream = await Stream.findById(streamId);

        if (!stream) {
            return res.status(404).json({
                success: false,
                message: 'Stream not found'
            });
        }

        console.log('📹 Deleting stream:', stream.title);

        // Stop FFmpeg if running
        if (stream.status === 'running' && stream.processId) {
            try {
                process.kill(stream.processId, 'SIGTERM');
                console.log('✅ FFmpeg process killed:', stream.processId);
            } catch (err) {
                console.log('⚠️  Could not kill process:', err.message);
            }
        }

        // Delete video file from VPS
        if (stream.videoPath) {
            const fs = require('fs');
            const path = require('path');

            // Handle both absolute and relative paths
            let fullPath;
            if (path.isAbsolute(stream.videoPath)) {
                fullPath = stream.videoPath;
            } else {
                fullPath = path.join(__dirname, '../../', stream.videoPath);
            }

            console.log('🗑️  Deleting video file:', fullPath);

            if (fs.existsSync(fullPath)) {
                fs.unlinkSync(fullPath);
                console.log('✅ Video file deleted');
            } else {
                console.log('⚠️  Video file not found:', fullPath);
            }
        }

        // Delete stream from database
        await Stream.findByIdAndDelete(streamId);

        console.log('✅ Stream deleted from database');

        res.json({
            success: true,
            message: 'Stream and video file deleted successfully'
        });

    } catch (error) {
        console.error('❌ Delete stream error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete stream: ' + error.message
        });
    }
};

exports.manualStartStream = async (req, res) => {
    try {
        const stream = await Stream.findById(req.params.id);

        if (!stream) {
            return res.status(404).json({ success: false, message: 'Stream not found' });
        }

        if (stream.status === 'running') {
            return res.status(400).json({ success: false, message: 'Already running' });
        }

        await ffmpegService.startStream(stream._id.toString());

        res.json({ success: true, message: 'Stream started' });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.manualStopStream = async (req, res) => {
    try {
        await ffmpegService.stopStream(req.params.id);
        res.json({ success: true, message: 'Stream stopped' });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getStreamStats = async (req, res) => {
    try {
        const [total, running, scheduled, completed] = await Promise.all([
            Stream.countDocuments(),
            Stream.countDocuments({ status: 'running' }),
            Stream.countDocuments({ status: 'scheduled' }),
            Stream.countDocuments({ status: 'completed' })
        ]);

        res.json({
            success: true,
            data: { total, running, scheduled, completed }
        });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
