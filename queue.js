const { getDb } = require('./db')
const { v4: uuidv4 } = require('uuid')

const VALID_TYPES = ['email', 'resize-image', 'generate-report', 'send-webhook']
const PRIORITIES = { critical: 1, high: 2, normal: 3, low: 4 }

function enqueue(type, priority, payload = {}) {
  const db = getDb()
  if (!VALID_TYPES.includes(type)) throw new Error(`Invalid type: ${type}`)
  if (typeof priority === 'string') priority = PRIORITIES[priority] || 3
  if (!priority || priority < 1 || priority > 4) priority = 3

  const id = uuidv4()
  const now = new Date().toISOString()

  db.prepare(`
    INSERT INTO jobs (id, type, priority, payload, created_at, updated_at, scheduled_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, type, priority, JSON.stringify(payload), now, now, now)

  return { id, type, priority, payload }
}

function dequeue(limit = 3) {
  const db = getDb()
  const now = new Date().toISOString()

  const jobs = db.prepare(`
    SELECT * FROM jobs
    WHERE status = 'pending' AND scheduled_at <= ?
    ORDER BY priority ASC, created_at ASC
    LIMIT ?
  `).all(now, limit)

  for (const job of jobs) {
    db.prepare(`
      UPDATE jobs SET status = 'running', started_at = ?, updated_at = ?
      WHERE id = ? AND status = 'pending'
    `).run(now, now, job.id)
  }

  return db.prepare(`
    SELECT * FROM jobs WHERE id IN (${jobs.map(j => `'${j.id}'`).join(',') || "'__none__'"})
    AND status = 'running'
  `).all()
}

function completeJob(jobId, result) {
  const db = getDb()
  const now = new Date().toISOString()
  db.prepare(`
    UPDATE jobs SET status = 'completed', completed_at = ?, updated_at = ?, payload = ?
    WHERE id = ?
  `).run(now, now, JSON.stringify(result), jobId)
}

function failJob(jobId, error) {
  const db = getDb()
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId)
  if (!job) return

  const attempts = job.attempts + 1
  const now = new Date().toISOString()

  if (attempts >= job.max_attempts) {
    db.prepare(`
      UPDATE jobs SET status = 'dead', attempts = ?, last_error = ?, updated_at = ?
      WHERE id = ?
    `).run(attempts, error, now, jobId)
  } else {
    const delay = Math.pow(5, attempts) * 1000
    const scheduledAt = new Date(Date.now() + delay).toISOString()
    db.prepare(`
      UPDATE jobs SET status = 'pending', attempts = ?, last_error = ?, updated_at = ?, scheduled_at = ?
      WHERE id = ?
    `).run(attempts, error, now, scheduledAt, jobId)
  }
}

function recordAttempt(jobId, attemptNumber, status, error) {
  const db = getDb()
  const now = new Date().toISOString()
  const finishedAt = status === 'running' ? null : now
  db.prepare(`
    INSERT INTO attempts (job_id, attempt_number, status, error, started_at, finished_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(jobId, attemptNumber, status, error || null, now, finishedAt)
}

function getJob(jobId) {
  const db = getDb()
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId)
  if (!job) return null
  job.attemptsList = db.prepare(
    'SELECT * FROM attempts WHERE job_id = ? ORDER BY attempt_number ASC'
  ).all(jobId)
  return job
}

function listJobs(statusFilter, typeFilter) {
  const db = getDb()
  let sql = 'SELECT * FROM jobs WHERE 1=1'
  const params = []
  if (statusFilter) {
    sql += ' AND status = ?'
    params.push(statusFilter)
  }
  if (typeFilter) {
    sql += ' AND type = ?'
    params.push(typeFilter)
  }
  sql += ' ORDER BY created_at DESC'
  return db.prepare(sql).all(...params)
}

function getStats() {
  const db = getDb()
  const counts = db.prepare(`
    SELECT status, COUNT(*) as count FROM jobs GROUP BY status
  `).all()

  const statusMap = { pending: 0, running: 0, completed: 0, failed: 0, dead: 0 }
  for (const row of counts) {
    statusMap[row.status] = row.count
  }

  const avgTime = db.prepare(`
    SELECT AVG(
      CAST(strftime('%s', completed_at) AS INTEGER) - CAST(strftime('%s', started_at) AS INTEGER)
    ) as avg_seconds
    FROM jobs WHERE status = 'completed' AND started_at IS NOT NULL AND completed_at IS NOT NULL
  `).get()

  const totalFinished = statusMap.completed + statusMap.failed + statusMap.dead
  const failureRate = totalFinished > 0
    ? ((statusMap.failed + statusMap.dead) / totalFinished * 100).toFixed(1)
    : '0.0'

  return {
    counts: statusMap,
    total: statusMap.pending + statusMap.running + statusMap.completed + statusMap.failed + statusMap.dead,
    avgCompletionTime: avgTime.avg_seconds ? Math.round(avgTime.avg_seconds) : null,
    failureRate: parseFloat(failureRate)
  }
}

function retryDead() {
  const db = getDb()
  const now = new Date().toISOString()
  const result = db.prepare(`
    UPDATE jobs SET status = 'pending', attempts = 0, last_error = NULL, updated_at = ?, scheduled_at = ?
    WHERE status = 'dead'
  `).run(now, now)
  return result.changes
}

function purgeCompleted() {
  const db = getDb()
  const result = db.prepare("DELETE FROM jobs WHERE status = 'completed'").run()
  return result.changes
}

function cancelJob(jobId) {
  const db = getDb()
  const result = db.prepare(
    "UPDATE jobs SET status = 'dead', updated_at = ? WHERE id = ? AND status = 'pending'"
  ).run(new Date().toISOString(), jobId)
  return result.changes > 0
}

module.exports = {
  enqueue,
  dequeue,
  completeJob,
  failJob,
  recordAttempt,
  getJob,
  listJobs,
  getStats,
  retryDead,
  purgeCompleted,
  cancelJob,
  VALID_TYPES,
  PRIORITIES
}
