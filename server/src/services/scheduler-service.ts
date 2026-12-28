import type { Pool } from 'pg';

export interface ScheduledJob {
  name: string;
  intervalMs: number;
  task: () => Promise<void>;
}

type Queryable = Pick<Pool, 'query'>;

export function deriveAdvisoryLockKey(name: string): number {
  let hash = 2166136261;

  for (let index = 0; index < name.length; index += 1) {
    hash ^= name.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash | 0;
}

export async function runWithAdvisoryLock(
  pool: Queryable,
  lockKey: number,
  task: () => Promise<void>,
): Promise<boolean> {
  const lockResult = await pool.query<{ locked: boolean }>(
    'SELECT pg_try_advisory_lock($1) AS locked',
    [lockKey],
  );

  if (!lockResult.rows[0]?.locked) {
    return false;
  }

  try {
    await task();
    return true;
  } finally {
    await pool.query('SELECT pg_advisory_unlock($1)', [lockKey]);
  }
}

export function startScheduler(
  pool: Queryable,
  jobs: ScheduledJob[],
  onError: (job: ScheduledJob, error: unknown) => void = (job, error) => {
    console.error(
      JSON.stringify({
        level: 'error',
        type: 'scheduled_job_failed',
        job: job.name,
        message: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      }),
    );
  },
): () => void {
  const timers = jobs.map((job) => {
    const timer = setInterval(() => {
      void runWithAdvisoryLock(pool, deriveAdvisoryLockKey(job.name), job.task).catch((error) => {
        onError(job, error);
      });
    }, job.intervalMs);

    timer.unref();
    return timer;
  });

  return () => {
    for (const timer of timers) {
      clearInterval(timer);
    }
  };
}
