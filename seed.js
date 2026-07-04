const { createApp } = require('./api')
const worker = require('./worker')
const { enqueue } = require('./queue')
const { getDb } = require('./db')

getDb()

const PORT = process.env.PORT || 3000
const app = createApp()
const server = app.listen(PORT, () => {
  const jobs = [
    ['email', 'critical', { to: 'alice@example.com' }],
    ['resize-image', 'high', { width: 1920, height: 1080 }],
    ['generate-report', 'normal', { format: 'pdf' }],
    ['send-webhook', 'low', { url: 'https://hook.example.com/1' }],
    ['email', 'high', { to: 'bob@test.com' }],
    ['resize-image', 'critical', { width: 800, height: 600 }],
    ['generate-report', 'low', { format: 'csv' }],
    ['send-webhook', 'normal', { url: 'https://hook.example.com/2' }],
    ['email', 'low', { to: 'carol@test.com' }],
    ['resize-image', 'normal', { width: 400, height: 300 }],
    ['generate-report', 'critical', { format: 'xlsx' }],
  ]

  for (const [type, priority, payload] of jobs) {
    const j = enqueue(type, priority, payload)
    console.log(`Enqueued ${type} ${priority} -> ${j.id.substring(0, 8)}`)
  }

  console.log('\nJobs enqueued, worker processing for 20s...')
})

worker.start()

setTimeout(() => {
  const { getStats } = require('./queue')
  const stats = getStats()
  console.log('\n=== Final Status ===')
  console.log(`Total:     ${stats.total}`)
  console.log(`Pending:   ${stats.counts.pending}`)
  console.log(`Running:   ${stats.counts.running}`)
  console.log(`Completed: ${stats.counts.completed}`)
  console.log(`Failed:    ${stats.counts.failed}`)
  console.log(`Dead:      ${stats.counts.dead}`)
  console.log(`Avg time:  ${stats.avgCompletionTime !== null ? stats.avgCompletionTime + 's' : 'N/A'}`)
  console.log(`Fail rate: ${stats.failureRate}%`)
  process.exit(0)
}, 20000)
