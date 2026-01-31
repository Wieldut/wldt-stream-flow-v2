const Stream = require('../models/Stream');
const ffmpegService = require('../services/ffmpegService');
const crypto = require('crypto');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');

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
        const { title, startTime, endTime, isLooping, channelId, streamKey, rtmpUrl } = req.body;

        console.log('📥 Create stream request:', { title, streamKey, rtmpUrl });

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Video file required' });
        }

        if (!streamKey || streamKey.trim() === '') {
            return res.status(400).json({ success: false, message: 'YouTube Stream Key required' });
        }

        const duration = await getVideoDuration(req.file.path);

        // Use custom RTMP URL or default YouTube
        const finalRtmpUrl = rtmpUrl || 'rtmp://a.rtmp.youtube.com/live2';
        const fullStreamUrl = `${finalRtmpUrl}/${streamKey}`;

        console.log('🎬 Stream URL:', fullStreamUrl);

        const stream = new Stream({
            title,
            fileName: req.file.originalname,
            filePath: req.file.path,
            fileSize: req.file.size,
            duration: Math.floor(duration),
            streamKey: streamKey,
            channelId: channelId || null,
            startTime: new Date(startTime),
            endTime: new Date(endTime),
            isLooping: isLooping === 'true',
            status: 'scheduled',
            streamUrl: fullStreamUrl,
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

exports.deleteStream = async (req, res) => {
    try {
        const stream = await Stream.findById(req.params.id);

        if (!stream) {
            return res.status(404).json({ success: false, message: 'Stream not found' });
        }

        if (stream.status === 'running') {
            await ffmpegService.stopStream(stream._id.toString());
        }

        if (fs.existsSync(stream.filePath)) {
            fs.unlinkSync(stream.filePath);
        }

        await stream.deleteOne();

        res.json({ success: true, message: 'Stream deleted' });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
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
