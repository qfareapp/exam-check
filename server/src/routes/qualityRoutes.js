const express = require('express');
const { checkBlur } = require('../controllers/qualityController');

const router = express.Router();

router.post('/blur-check', checkBlur);

module.exports = router;
