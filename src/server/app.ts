import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import type { Collection } from 'mongodb';
import { MAX_NAME_LENGTH, type ContestDetail, type ContestSummary } from '../shared/contests.js';
import type { ContestDocument } from './db.js';

const visitorPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function summary(contest: Pick<ContestDocument, 'id' | 'categoryName' | 'contestName'>, submissionCount: number): ContestSummary {
  return {
    id: contest.id,
    categoryName: contest.categoryName,
    contestName: contest.contestName,
    submissionCount,
  };
}

function detail(contest: ContestDocument, visitor?: string): ContestDetail {
  const votes = contest.votes ?? [];
  const totals = new Map<string, number>();
  for (const vote of votes) {
    totals.set(vote.nameId, (totals.get(vote.nameId) ?? 0) + 1);
  }
  return {
    ...summary(contest, contest.names.length),
    description: contest.description.trim(),
    names: contest.names.map(({ id, name }) => ({ id, name, votes: totals.get(id) ?? 0 })),
    votedFor: votes.find(vote => vote.voterId === visitor)?.nameId ?? null,
  };
}

export function createApp(contests: Collection<ContestDocument>, clientDirectory?: string) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '4kb' }));
  app.use('/api', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/contests', async (_request, response) => {
    const rows = await contests.aggregate<ContestSummary>([
      { $sort: { contestName: 1, id: 1 } },
      { $project: { _id: 0, id: 1, categoryName: 1, contestName: 1, submissionCount: { $size: '$names' } } },
    ]).toArray();
    response.json(rows);
  });

  app.get('/api/contests/:id', async (request, response) => {
    const contest = await contests.findOne({ id: request.params.id });
    if (!contest) {
      response.status(404).json({ error: 'Contest not found.' });
      return;
    }
    response.json(detail(contest, request.get('X-Demo-Visitor')?.toLowerCase()));
  });

  app.post('/api/contests/:id/names', async (request, response) => {
    const rawName: unknown = request.body?.name;
    const name = typeof rawName === 'string' ? rawName.trim().replace(/\s+/g, ' ') : '';
    if (!name || name.length > MAX_NAME_LENGTH) {
      response.status(400).json({ error: `Enter a name between 1 and ${MAX_NAME_LENGTH} characters.` });
      return;
    }

    const id = request.params.id;
    const updated = await contests.findOneAndUpdate(
      { id, 'names.name': { $ne: name } },
      { $push: { names: { id: randomUUID(), name, timestamp: new Date() } } },
      { returnDocument: 'after', collation: { locale: 'en', strength: 2 } },
    );
    if (updated) {
      response.status(201).json(detail(updated, request.get('X-Demo-Visitor')?.toLowerCase()));
    } else if (await contests.findOne({ id }, { projection: { _id: 1 } })) {
      response.status(409).json({ error: 'That name has already been submitted.' });
    } else {
      response.status(404).json({ error: 'Contest not found.' });
    }
  });

  app.post('/api/contests/:id/votes', async (request, response) => {
    const voterId = request.get('X-Demo-Visitor')?.toLowerCase();
    const nameId: unknown = request.body?.nameId;
    if (!voterId || !visitorPattern.test(voterId) || typeof nameId !== 'string' || !nameId || nameId.length > 100) {
      response.status(400).json({ error: 'A demo visitor and a valid name selection are required.' });
      return;
    }

    const id = request.params.id;
    const updated = await contests.findOneAndUpdate(
      { id, 'names.id': nameId, 'votes.voterId': { $ne: voterId } },
      { $push: { votes: { voterId, nameId } } },
      { returnDocument: 'after' },
    );
    if (updated) {
      response.status(201).json(detail(updated, voterId));
    } else if (await contests.findOne({ id, 'names.id': nameId }, { projection: { _id: 1 } })) {
      response.status(409).json({ error: 'You already voted in this contest.' });
    } else {
      response.status(404).json({ error: 'Contest or submitted name not found.' });
    }
  });

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API endpoint not found.' });
  });
  if (clientDirectory) {
    app.use(express.static(clientDirectory));
    app.get('/contests/:id', (_request, response) => {
      response.sendFile('index.html', { root: clientDirectory });
    });
  }

  const handleError: ErrorRequestHandler = (error, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    if (error.status === 400 || error.status === 413) {
      response.status(error.status).json({
        error: error.status === 413 ? 'Request body is too large.' : 'Invalid JSON request.',
      });
      return;
    }
    console.error(error);
    response.status(500).json({ error: 'Something went wrong. Please try again.' });
  };
  app.use(handleError);
  return app;
}
