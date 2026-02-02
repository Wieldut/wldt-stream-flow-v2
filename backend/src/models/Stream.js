const mongoose = require('mongoose');

const streamSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    fileName: {
        type: String,
        required: true
    },
    filePath: {
        type: String,
        required: true
    },
    r2Key: { 
	type: String, 
	default: null 
    },
    fileSize: {
        type: Number,
        required: true
    },
    duration: {
        type: Number,
        default: 0
    },
    streamKey: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    channelId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Channel',
        default: null
    },
    startTime: {
        type: Date,
        required: true,
        index: true
    },
    endTime: {
        type: Date,
        required: true
    },
    isLooping: {
        type: Boolean,
        default: false
    },
    status: {
        type: String,
        enum: ['scheduled', 'running', 'stopped', 'completed', 'error'],
        default: 'scheduled',
        index: true
    },
    streamUrl: {
        type: String,
        default: ''
    },
    actualStartTime: Date,
    actualEndTime: Date,
    errorMessage: String,
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

streamSchema.index({ status: 1, startTime: 1 });

module.exports = mongoose.model('Stream', streamSchema);
