const ffmpeg = require('fluent-ffmpeg');
const Stream = require('../models/Stream');
const fs = require('fs');

class FFmpegService {
    constructor() {
        this.activeStreams = new Map();
        this.maxConcurrentStreams = parseInt(process.env.MAX_CONCURRENT_STREAMS) || 1;
    }

    canStartNewStream() {
        return this.activeStreams.size < this.maxConcurrentStreams;
    }

    async startStream(streamId) {
        try {
            if (!this.canStartNewStream()) {
                throw new Error(`Maximum ${this.maxConcurrentStreams} concurrent stream(s) reached`);
            }

            const stream = await Stream.findById(streamId);
            if (!stream) throw new Error('Stream not found');

            if (this.activeStreams.has(streamId)) {
                console.log(`Stream ${streamId} already running`);
                return { success: false, message: 'Already running' };
            }

            if (!fs.existsSync(stream.filePath)) {
                throw new Error('Video file not found');
            }

            // Use streamUrl from database (YouTube URL + Stream Key)
            const rtmpUrl = stream.streamUrl || `${process.env.RTMP_SERVER}/${stream.streamKey}`;


            const preset = process.env.FFMPEG_PRESET || 'ultrafast';
            const maxBitrate = process.env.VIDEO_MAX_BITRATE || '1500k';
            const resolution = process.env.VIDEO_RESOLUTION || '854:480';

            console.log(`🎬 Starting stream: ${stream.title}`);
            console.log(`📹 Preset: ${preset} | Resolution: ${resolution} | Bitrate: ${maxBitrate}`);

            const command = ffmpeg(stream.filePath)
                .inputOptions([
                    '-re',
                    '-stream_loop', stream.isLooping ? '-1' : '0'
                ])
                .outputOptions([
                    '-c:v libx264',
                    `-preset ${preset}`,
                    `-maxrate ${maxBitrate}`,
                    '-bufsize 3000k',
                    '-pix_fmt yuv420p',
                    '-g 60',
                    `-vf scale=${resolution}`,
                    '-c:a aac',
                    '-b:a 96k',
                    '-ar 44100',
                    '-threads 1',
                    '-f flv'
                ])
                .output(rtmpUrl)
                .on('start', async (commandLine) => {
                    console.log(`✅ FFmpeg started`);

                    await Stream.findByIdAndUpdate(streamId, {
                        status: 'running',
                        actualStartTime: new Date(),
                        streamUrl: rtmpUrl
                    });

                    if (global.wss) {
                        this.broadcast({
                            type: 'stream:started',
                            data: { streamId, title: stream.title }
                        });
                    }
                })
                .on('progress', (progress) => {
                    if (progress.percent && progress.percent % 10 === 0) {
                        console.log(`⏱️  ${stream.title}: ${Math.floor(progress.percent)}%`);
                    }
                })
                .on('error', async (err) => {
                    console.error(`❌ FFmpeg error: ${err.message}`);

                    await Stream.findByIdAndUpdate(streamId, {
                        status: 'error',
                        errorMessage: err.message,
                        actualEndTime: new Date()
                    });

                    this.activeStreams.delete(streamId);

                    if (global.wss) {
                        this.broadcast({
                            type: 'stream:error',
                            data: { streamId, error: err.message }
                        });
                    }
                })
                .on('end', async () => {
                    console.log(`✅ Stream ${streamId} ended`);

                    if (stream.isLooping && Date.now() < stream.endTime.getTime()) {
                        console.log(`🔄 Will restart looping stream`);
                    } else {
                        await Stream.findByIdAndUpdate(streamId, {
                            status: 'completed',
                            actualEndTime: new Date()
                        });

                        this.activeStreams.delete(streamId);

                        if (global.wss) {
                            this.broadcast({
                                type: 'stream:ended',
                                data: { streamId }
                            });
                        }
                    }
                });

            command.run();
            this.activeStreams.set(streamId, command);

            return { success: true, streamId };

        } catch (error) {
            console.error('Error starting stream:', error);
            throw error;
        }
    }

    async stopStream(streamId) {
        try {
            const command = this.activeStreams.get(streamId);

            if (command) {
                command.kill('SIGKILL');
                this.activeStreams.delete(streamId);

                await Stream.findByIdAndUpdate(streamId, {
                    status: 'stopped',
                    actualEndTime: new Date()
                });

                console.log(`🛑 Stream ${streamId} stopped`);

                if (global.wss) {
                    this.broadcast({
                        type: 'stream:stopped',
                        data: { streamId }
                    });
                }

                return { success: true, streamId };
            }

            return { success: false, message: 'Stream not active' };
        } catch (error) {
            console.error('Error stopping stream:', error);
            throw error;
        }
    }

    getActiveStreams() {
        return Array.from(this.activeStreams.keys());
    }

    async stopAllStreams() {
        const streamIds = Array.from(this.activeStreams.keys());

        for (const streamId of streamIds) {
            await this.stopStream(streamId);
        }

        console.log(`🛑 All streams stopped (${streamIds.length})`);
    }

    broadcast(message) {
        if (global.wss) {
            global.wss.clients.forEach(client => {
                if (client.readyState === 1) {
                    client.send(JSON.stringify(message));
                }
            });
        }
    }
}

module.exports = new FFmpegService();
