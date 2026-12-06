import { MongoClient } from 'mongodb';
import { config } from './config.js';

export interface ContestDocument {
  id: string;
  categoryName: string;
  contestName: string;
  description: string;
  names: { id: string; name: string; timestamp: Date }[];
  votes?: { voterId: string; nameId: string }[];
}

export async function openDatabase(
  uri = config.mongoUri,
  databaseName = config.databaseName,
) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const contests = client.db(databaseName).collection<ContestDocument>('contests');
    await contests.createIndex({ id: 1 }, { unique: true });
    return { contests, close: () => client.close() };
  } catch (error) {
    await client.close();
    throw error;
  }
}
