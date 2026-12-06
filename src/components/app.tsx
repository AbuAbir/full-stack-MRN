import { useEffect, useState, type FormEvent } from 'react';
import { MAX_NAME_LENGTH, type ContestDetail, type ContestSummary } from '../shared/contests.js';

function demoVisitor() {
  const key = 'naming-contests-visitor';
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem(key, id);
  return id;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch('/api/contests' + path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Request failed.');
  return data as T;
}

function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(setData).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [load, attempt]);

  function retry() {
    setError('');
    setAttempt(previous => previous + 1);
  }
  return { data, setData, error, retry };
}

function LoadStatus({ error, retry }: { error: string; retry: () => void }) {
  return error ? (
    <div role="alert" className="notice">
      <p>{error}</p>
      <button type="button" onClick={retry}>Try again</button>
    </div>
  ) : <p role="status">Loading contests…</p>;
}

function loadContests(signal: AbortSignal) {
  return request<ContestSummary[]>('', { signal });
}

function ContestList() {
  const { data, error, retry } = useResource(loadContests);
  return (
    <>
      <div className="intro">
        <h1>Find the right name.</h1>
        <p>Browse open naming briefs, suggest a name, and vote for your favorite.</p>
      </div>
      <div className="section-heading">
        <h2>Open contests</h2>
        {data && <span>{data.length} available</span>}
      </div>
      {!data && <LoadStatus error={error} retry={retry} />}
      {data?.length === 0 && <p>No contests are available yet.</p>}
      <ul className="contest-grid">
        {data?.map(contest => (
          <li key={contest.id}>
            <a className="contest-card" href={`/contests/${encodeURIComponent(contest.id)}`}>
              <span className="category">{contest.categoryName}</span>
              <h3>{contest.contestName}</h3>
              <span className="card-footer">
                {contest.submissionCount} {contest.submissionCount === 1 ? 'submission' : 'submissions'}
                <span aria-hidden="true">↗</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

const contestPath = window.location.pathname.match(/^\/contests\/([^/]+)\/?$/)?.[1];

function loadContest(signal: AbortSignal) {
  return request<ContestDetail>(`/${contestPath}`, {
    signal,
    headers: { 'X-Demo-Visitor': demoVisitor() },
  });
}

function ContestPage() {
  const { data, setData, error, retry } = useResource(loadContest);
  const [name, setName] = useState('');
  const [pending, setPending] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [confirmation, setConfirmation] = useState('');

  async function save(action: 'names' | 'votes', value: string) {
    setPending(true);
    setSubmissionError('');
    setConfirmation('');
    try {
      const updated = await request<ContestDetail>(`/${contestPath}/${action}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Demo-Visitor': demoVisitor(),
        },
        body: JSON.stringify(action === 'names' ? { name: value } : { nameId: value }),
      });
      setData(updated);
      if (action === 'names') setName('');
      setConfirmation(action === 'names' ? 'Your name was submitted.' : 'Your vote was recorded.');
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : 'Request failed.');
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save('names', name);
  }

  return (
    <>
      <a className="back" href="/">← All contests</a>
      {!data ? <LoadStatus error={error} retry={retry} /> : (
        <>
          <div className="intro detail-intro">
            <span className="category">{data.categoryName}</span>
            <h1>{data.contestName}</h1>
            <p className="description">{data.description}</p>
          </div>
          <div className="detail-grid">
            <section aria-labelledby="submissions">
              <h2 id="submissions">Submitted names</h2>
              {!data.names.length && <p>No names yet. Add the first suggestion.</p>}
              <ul className="name-list">
                {data.names.map(entry => (
                  <li key={entry.id}>
                    <div>
                      <strong>{entry.name}</strong>
                      <small>{entry.votes} {entry.votes === 1 ? 'vote' : 'votes'}</small>
                    </div>
                    {data.votedFor === entry.id ? <span className="your-vote">Your vote</span> :
                      <button type="button" className="secondary" aria-label={`Vote for ${entry.name}`}
                        disabled={pending || data.votedFor !== null}
                        onClick={() => void save('votes', entry.id)}>Vote</button>}
                  </li>
                ))}
              </ul>
            </section>
            <section className="submit-panel" aria-labelledby="suggest">
              <h2 id="suggest">Suggest a name</h2>
              <form onSubmit={submit}>
                <label htmlFor="name">Your suggestion</label>
                <input id="name" value={name} onChange={event => setName(event.target.value)}
                  maxLength={MAX_NAME_LENGTH} required disabled={pending} />
                <button disabled={pending || !name.trim()}>Submit name</button>
              </form>
            </section>
          </div>
          <div className="feedback">
            {submissionError && <p role="alert">{submissionError}</p>}
            <p role="status">{confirmation}</p>
          </div>
        </>
      )}
    </>
  );
}

export default function App() {
  return (
    <>
      <header className="site-header"><div className="shell"><a href="/">Naming Contests</a></div></header>
      <main className="shell">{contestPath ? <ContestPage /> : <ContestList />}</main>
    </>
  );
}
