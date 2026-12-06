import { openDatabase } from '../server/db.js';
import { fixtures } from './fixtures.js';

const { contests, close } = await openDatabase();
try {
  const result = await contests.bulkWrite(fixtures.map(contest => ({
    updateOne: {
      filter: { id: contest.id },
      update: { $setOnInsert: contest },
      upsert: true,
    },
  })));
  console.info(`Added ${result.upsertedCount} demo contests.`);
} finally {
  await close();
}
