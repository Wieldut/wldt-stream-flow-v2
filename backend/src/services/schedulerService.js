const cron = require('node-cron');
const Stream = require('../models/Stream');
const ffmpegService = require('./ffmpegService');

class SchedulerService {
    constructor() {
        this.cronJob = null;
    }

    initScheduler() {
        this.cronJob = cron.schedule('*/30 * * * * *', async () => {
            await this.checkScheduledStreams();
        });

        console.log('⏰ Scheduler initialized - checking every 30 seconds');
        this.checkScheduledStreams();
    }

    async checkScheduledStreams() {
        try {
            const now = new Date();

            const streamsToStart = await Stream.find({
                status: 'scheduled',
                startTime: { $lte: now },
                endTime: { $gt: now }
            }).limit(5);

            for (const stream of streamsToStart) {
                if (ffmpegService.canStartNewStream()) {
                    console.log(`🚀 Auto-starting: ${stream.title}`);
                    await ffmpegService.startStream(stream._id.toString());
                }
            }

            const streamsToStop = await Stream.find({
                status: 'running',
                endTime: { $lte: now }
            });

            for (const stream of streamsToStop) {
                if (!stream.isLooping) {
                    console.log(`🛑 Auto-stopping: ${stream.title}`);
                    await ffmpegService.stopStream(stream._id.toString());
                }
            }

            const loopingStreams = await Stream.find({
                status: 'completed',
                isLooping: true,
                endTime: { $gt: now }
            });

            for (const stream of loopingStreams) {
                if (ffmpegService.canStartNewStream()) {
                    console.log(`🔄 Restarting loop: ${stream.title}`);
                    await Stream.findByIdAndUpdate(stream._id, { status: 'scheduled' });
                    await ffmpegService.startStream(stream._id.toString());
                }
            }

        } catch (error) {
            console.error('❌ Scheduler error:', error);
        }
    }

    stopScheduler() {
        if (this.cronJob) {
            this.cronJob.stop();
            console.log('⏰ Scheduler stopped');
        }
    }
}

module.exports = new SchedulerService();
