const express = require('express');
const { listReports } = require('../controllers/reportController');

const router = express.Router();

router.get('/', listReports);

module.exports = router;
