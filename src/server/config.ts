const env = process.env;

export const config = {
  port: Number(env.PORT ?? 8081),
  host: env.HOST ?? '127.0.0.1',
  mongoUri: env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017',
  databaseName: env.DATABASE_NAME ?? 'naming_contests_demo',
};
