const app = require('./app');
const connectDb = require('./config/db');
const env = require('./config/env');

async function bootstrap() {
  await connectDb();
  app.listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Bootstrap error:', err);
  process.exit(1);
});
