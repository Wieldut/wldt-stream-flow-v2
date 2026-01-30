const express = require('express');
const router = express.Router();
const channelController = require('../controllers/channelController');
const auth = require('../middleware/auth');

router.post('/', auth, channelController.createChannel);
router.get('/', auth, channelController.getAllChannels);
router.get('/:id', auth, channelController.getChannel);
router.put('/:id', auth, channelController.updateChannel);
router.delete('/:id', auth, channelController.deleteChannel);

module.exports = router;
