const dotenv = require('dotenv');

dotenv.config();

const env = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  clientUrl: process.env.CLIENT_URL || '*',
  ocrProvider: process.env.OCR_PROVIDER || 'tesseract',
  googleCredentialsPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
  gradingProvider: process.env.GRADING_PROVIDER || 'rule_based',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  ocrSpellNormalizeWithLlm: String(process.env.OCR_SPELL_NORMALIZE_WITH_LLM || 'false') === 'true',
};

module.exports = env;
