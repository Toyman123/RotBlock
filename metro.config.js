const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Dev server only: serve the laptop homepage at /welcome, as public/vercel.json does in production.
config.server.enhanceMiddleware = (metro) => (req, res, next) => {
  if (req.url.split('?')[0] === '/welcome') req.url = '/welcome.html';
  return metro(req, res, next);
};

module.exports = config;
