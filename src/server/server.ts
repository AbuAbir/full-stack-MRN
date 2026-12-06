import { resolve } from 'node:path';
import { createApp } from './app.js';
import { config } from './config.js';
import { openDatabase } from './db.js';

const { contests, close } = await openDatabase();
const server = createApp(contests, resolve('dist')).listen(config.port, config.host, () => {
  console.info(`Naming Contests is listening at http://${config.host}:${config.port}`);
});

server.on('error', async error => {
  console.error(error);
  await close();
  process.exitCode = 1;
});

function shutDown() {
  server.close(() => {
    void close().catch(error => {
      console.error(error);
      process.exitCode = 1;
    });
  });
}

process.once('SIGINT', shutDown);
process.once('SIGTERM', shutDown);
