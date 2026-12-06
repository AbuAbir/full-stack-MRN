import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { openDatabase } from '../src/server/db.js';
import { config } from '../src/server/config.js';
import { createApp } from '../src/server/app.js';
import type { ContestDetail, ContestSummary } from '../src/shared/contests.js';

test('contest API preserves fixtures and handles concurrent writes', async context => {
  const databaseName = `mrn_test_${randomUUID().replaceAll('-', '')}`;
  const { contests, close } = await openDatabase(config.mongoUri, databaseName);
  context.after(async () => {
    try {
      await contests.drop();
    } finally {
      await close();
    }
  });
  const server = createApp(contests).listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  }));
  const address = server.address();
  assert(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api/contests`;
  const path = '/cognitive-building-bricks';
  const voter = randomUUID();

  function seed() {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/dev/load-test-data.ts'], {
      env: { ...process.env, DATABASE_NAME: databaseName },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }

  function post(endpoint: string, data: object, visitor: string = voter) {
    return fetch(base + path + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Demo-Visitor': visitor },
      body: JSON.stringify(data),
    });
  }

  await context.test('empty list, seeded list, detail and missing contest', async () => {
    const empty = await fetch(base);
    assert.deepEqual(await empty.json(), []);
    assert.match(seed(), /Added 4 demo contests/);
    const list = await fetch(base);
    const summaries: ContestSummary[] = await list.json();
    assert.equal(summaries.length, 4);
    assert.equal(summaries.find(contest => contest.id === path.slice(1))?.submissionCount, 2);
    const detail = await fetch(base + path);
    assert.equal(detail.status, 200);
    assert.equal((await detail.json()).names.length, 2);
    assert.equal((await fetch(base + '/missing')).status, 404);
  });

  let submittedId = '';
  await context.test('validates names and accepts one concurrent case-insensitive duplicate', async () => {
    assert.equal((await post('/names', { name: '  ' })).status, 400);
    assert.equal((await post('/names', { name: 'x'.repeat(81) })).status, 400);
    const responses = await Promise.all([
      post('/names', { name: '  Bright   Bricks  ' }),
      post('/names', { name: 'bright bricks' }),
    ]);
    assert.deepEqual(responses.map(response => response.status).sort(), [201, 409]);
    const created = responses.find(response => response.status === 201);
    assert(created);
    const detail: ContestDetail = await created.json();
    submittedId = detail.names.find(entry => entry.name.toLowerCase() === 'bright bricks')?.id ?? '';
    assert(submittedId);
  });

  await context.test('counts one concurrent vote per visitor and retains it when reseeded', async () => {
    assert.equal((await post('/votes', { nameId: submittedId }, 'invalid')).status, 400);
    assert.equal((await post('/votes', { nameId: 'missing' })).status, 404);
    const responses = await Promise.all([
      post('/votes', { nameId: submittedId }),
      post('/votes', { nameId: 'mind-assembly' }),
    ]);
    assert.deepEqual(responses.map(response => response.status).sort(), [201, 409]);
    assert.match(seed(), /Added 0 demo contests/);
    const response = await fetch(base + path, { headers: { 'X-Demo-Visitor': voter } });
    const detail: ContestDetail = await response.json();
    assert.equal(detail.names.length, 3);
    assert.equal(detail.names.reduce((sum, entry) => sum + entry.votes, 0), 1);
    assert.equal(detail.names.find(entry => entry.id === detail.votedFor)?.votes, 1);
    assert(!JSON.stringify(detail).includes(voter));
    assert.equal((await post('/votes', { nameId: submittedId }, randomUUID())).status, 201);
  });
});
