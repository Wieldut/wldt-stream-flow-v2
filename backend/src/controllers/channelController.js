const Channel = require('../models/Channel');

exports.createChannel = async (req, res) => {
    try {
        const { name, description } = req.body;

        const channel = new Channel({ name, description });
        await channel.save();

        res.status(201).json({
            success: true,
            message: 'Channel created successfully',
            data: channel
        });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getAllChannels = async (req, res) => {
    try {
        const channels = await Channel.find().sort({ createdAt: -1 }).lean();
        res.json({ success: true, data: channels });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getChannel = async (req, res) => {
    try {
        const channel = await Channel.findById(req.params.id).lean();

        if (!channel) {
            return res.status(404).json({ success: false, message: 'Channel not found' });
        }

        res.json({ success: true, data: channel });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateChannel = async (req, res) => {
    try {
        const { name, description, isActive } = req.body;
        const channel = await Channel.findById(req.params.id);

        if (!channel) {
            return res.status(404).json({ success: false, message: 'Channel not found' });
        }

        if (name) channel.name = name;
        if (description !== undefined) channel.description = description;
        if (isActive !== undefined) channel.isActive = isActive;

        await channel.save();

        res.json({ success: true, message: 'Channel updated successfully', data: channel });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteChannel = async (req, res) => {
    try {
        const channel = await Channel.findById(req.params.id);

        if (!channel) {
            return res.status(404).json({ success: false, message: 'Channel not found' });
        }

        await channel.deleteOne();

        res.json({ success: true, message: 'Channel deleted successfully' });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
