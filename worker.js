const { dequeue, completeJob, failJob, recordAttempt } = require('./queue')
const { getHandler } = require('./handlers')

let running = false
let intervalHandle = null

function log(msg) {
  const ts = new Date().toISOString()
  console.log(`[${ts}] [WORKER] ${msg}`)
}

async function processJob(job) {
  const attemptNum = job.attempts + 1
  log(`Processing job ${job.id} (${job.type}) attempt ${attemptNum}/${job.max_attempts}`)

  recordAttempt(job.id, attemptNum, 'running')

  try {
    const handler = getHandler(job.type)
    const result = await handler(JSON.parse(job.payload || '{}'))
    completeJob(job.id, result)
    recordAttempt(job.id, attemptNum, 'completed')
    log(`Completed job ${job.id} (${job.type})`)
  } catch (err) {
    const errorMsg = err.message
    recordAttempt(job.id, attemptNum, 'failed', errorMsg)
    failJob(job.id, errorMsg)
    log(`Failed job ${job.id} (${job.type}): ${errorMsg}`)
  }
}

async function poll() {
  if (running) return
  running = true

  try {
    const jobs = dequeue(3)
    if (jobs.length > 0) {
      log(`Dequeued ${jobs.length} job(s)`)
      await Promise.all(jobs.map(processJob))
    }
  } catch (err) {
    log(`Poll error: ${err.message}`)
  } finally {
    running = false
  }
}

function start(intervalMs = 2000) {
  log('Worker started')
  poll()
  intervalHandle = setInterval(poll, intervalMs)
}

function stop() {
  if (intervalHandle) {
    clearInterval(intervalHandle)
    intervalHandle = null
  }
  log('Worker stopped')
}

module.exports = { start, stop }
