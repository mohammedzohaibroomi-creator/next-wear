import crypto from 'node:crypto';
import { dbAll, dbGet, dbRun, getDbStatus, logAiActivity } from './db.js';
import { getAutomationEnv } from './config.js';
import { redactSecrets } from './crypto.js';

export interface AutomationJobRow {
  id: number;
  job_uid: string;
  job_type: string;
  idempotency_key: string | null;
  payload_json: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  attempts: number;
  max_attempts: number;
  next_run_at: string;
  last_error: string | null;
  result_json: string | null;
  created_at: string;
  updated_at: string;
}

export type JobHandler = (payload: Record<string, unknown>, job: AutomationJobRow) => Promise<unknown>;

const handlers = new Map<string, JobHandler>();
let workerTimer: NodeJS.Timeout | null = null;
let ticking = false;
let lastTickAt: string | null = null;

export function registerJobHandler(jobType: string, handler: JobHandler): void {
  handlers.set(jobType, handler);
}

export async function enqueueJob(params: {
  jobType: string;
  payload: Record<string, unknown>;
  idempotencyKey?: string;
  maxAttempts?: number;
}): Promise<{ jobUid: string; deduplicated: boolean }> {
  if (params.idempotencyKey) {
    const existing = await dbGet<AutomationJobRow>(
      `SELECT * FROM automation_jobs WHERE idempotency_key = $1`,
      [params.idempotencyKey]
    );
    if (existing) {
      return { jobUid: existing.job_uid, deduplicated: true };
    }
  }

  const jobUid = `job_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  await dbRun(
    `INSERT INTO automation_jobs (job_uid, job_type, idempotency_key, payload_json, status, max_attempts)
     VALUES ($1, $2, $3, $4, 'queued', $5)`,
    [
      jobUid,
      params.jobType,
      params.idempotencyKey || null,
      JSON.stringify(params.payload),
      params.maxAttempts ?? 5,
    ]
  );

  return { jobUid, deduplicated: false };
}

function computeNextRunIso(attempt: number): string {
  // Exponential backoff: 15s, 30s, 60s, 120s, 240s
  const delayMs = Math.min(15_000 * Math.pow(2, Math.max(0, attempt - 1)), 15 * 60_000);
  return new Date(Date.now() + delayMs).toISOString();
}

export async function processSingleJob(job: AutomationJobRow): Promise<{ ok: boolean; status: string; error?: string }> {
  const handler = handlers.get(job.job_type);
  if (!handler) {
    const err = `No registered handler for job_type="${job.job_type}"`;
    await dbRun(
      `UPDATE automation_jobs SET status = 'failed', last_error = $1, updated_at = NOW() WHERE job_uid = $2`,
      [err, job.job_uid]
    );
    return { ok: false, status: 'failed', error: err };
  }

  const nextAttempts = job.attempts + 1;
  await dbRun(
    `UPDATE automation_jobs SET status = 'processing', attempts = $1, updated_at = NOW() WHERE job_uid = $2`,
    [nextAttempts, job.job_uid]
  );

  try {
    const payload = JSON.parse(job.payload_json || '{}') as Record<string, unknown>;
    const result = await handler(payload, { ...job, attempts: nextAttempts });
    await dbRun(
      `UPDATE automation_jobs SET status = 'completed', result_json = $1, last_error = NULL, updated_at = NOW() WHERE job_uid = $2`,
      [JSON.stringify(redactSecrets(result ?? {})), job.job_uid]
    );
    return { ok: true, status: 'completed' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const cleanMsg = String(redactSecrets(message));
    const retryable = nextAttempts < job.max_attempts;

    if (retryable) {
      const nextIso = computeNextRunIso(nextAttempts);
      const { postgresConnected } = getDbStatus();
      const nextDateVal = postgresConnected ? nextIso : nextIso.replace('T', ' ').slice(0, 19);
      await dbRun(
        `UPDATE automation_jobs SET status = 'queued', next_run_at = $1, last_error = $2, updated_at = NOW() WHERE job_uid = $3`,
        [nextDateVal, cleanMsg, job.job_uid]
      );
      await logAiActivity({
        actor: 'job_worker',
        action: `job_retry_scheduled:${job.job_type}`,
        status: 'error',
        summary: `Job ${job.job_uid} attempt ${nextAttempts}/${job.max_attempts} failed; scheduled exponential retry.`,
        details: { jobUid: job.job_uid, attempts: nextAttempts, nextRunAt: nextIso },
        errorMessage: cleanMsg,
      });
      return { ok: false, status: 'queued', error: cleanMsg };
    } else {
      await dbRun(
        `UPDATE automation_jobs SET status = 'failed', last_error = $1, updated_at = NOW() WHERE job_uid = $2`,
        [cleanMsg, job.job_uid]
      );
      await logAiActivity({
        actor: 'job_worker',
        action: `job_failed:${job.job_type}`,
        status: 'error',
        summary: `Job ${job.job_uid} exhausted ${job.max_attempts} attempts.`,
        details: { jobUid: job.job_uid, attempts: nextAttempts },
        errorMessage: cleanMsg,
      });
      return { ok: false, status: 'failed', error: cleanMsg };
    }
  }
}

export async function runQueueCycle(limit = 5): Promise<number> {
  if (ticking) return 0;
  ticking = true;
  lastTickAt = new Date().toISOString();
  let processed = 0;

  try {
    const dueJobs = await dbAll<AutomationJobRow>(
      `SELECT * FROM automation_jobs WHERE status = 'queued' AND next_run_at <= NOW() ORDER BY id ASC LIMIT $1`,
      [limit]
    );
    for (const job of dueJobs) {
      await processSingleJob(job);
      processed++;
    }
  } finally {
    ticking = false;
  }
  return processed;
}

export async function retryJobByUid(jobUid: string): Promise<{ ok: boolean; status: string; error?: string }> {
  const job = await dbGet<AutomationJobRow>(`SELECT * FROM automation_jobs WHERE job_uid = $1`, [jobUid]);
  if (!job) {
    return { ok: false, status: 'not_found', error: `Job ${jobUid} not found` };
  }
  await dbRun(
    `UPDATE automation_jobs SET status = 'queued', next_run_at = NOW(), updated_at = NOW() WHERE job_uid = $1`,
    [jobUid]
  );
  return processSingleJob({ ...job, status: 'queued' });
}

export function startAutomationWorker(intervalMs = 5000): void {
  const env = getAutomationEnv();
  if (!env.workerEnabled || workerTimer) return;
  workerTimer = setInterval(() => {
    runQueueCycle(5).catch((err) => {
      console.error('Automation queue tick error:', err);
    });
  }, intervalMs);
  console.log(`Antigravity Automation Queue Worker started (poll=${intervalMs}ms).`);
}

export function getWorkerHeartbeat() {
  return {
    running: Boolean(workerTimer),
    lastTickAt,
    registeredHandlers: Array.from(handlers.keys()),
  };
}
