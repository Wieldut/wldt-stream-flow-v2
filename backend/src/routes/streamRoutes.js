const express = require('express');
const router = express.Router();
const streamController = require('../controllers/streamController');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/', auth, upload.single('video'), streamController.createStream);
router.get('/', auth, streamController.getAllStreams);
router.get('/stats', auth, streamController.getStreamStats);
router.get('/:id', auth, streamController.getStream);
router.put('/:id', auth, streamController.updateStream);
router.delete('/:id', auth, streamController.deleteStream);
router.post('/:id/start', auth, streamController.manualStartStream);
router.post('/:id/stop', auth, streamController.manualStopStream);

module.exports = router;
