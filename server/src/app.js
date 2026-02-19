const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');

const app = express();

app.use(cors({ origin: env.clientUrl === '*' ? true : env.clientUrl }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(morgan('dev'));

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'copycheck-server' });
});

app.use('/api', routes);

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      message: 'Uploaded file is too large. Please compress the PDF/image or upload fewer pages at once.',
    });
  }
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
  });
});

module.exports = app;
