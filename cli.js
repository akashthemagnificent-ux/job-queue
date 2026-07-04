const { enqueue, listJobs, getStats, retryDead, purgeCompleted } = require('./queue')
const { PRIORITIES } = require('./queue')

const command = process.argv[2]

async function main() {
  switch (command) {
    case 'enqueue': {
      const type = process.argv[3]
      const priorityRaw = process.argv[4]
      const payloadRaw = process.argv[5]

      if (!type) {
        console.error('Usage: node cli.js enqueue <type> <priority> [payload JSON]')
        process.exit(1)
      }

      let priority = priorityRaw
      if (PRIORITIES[priorityRaw]) priority = PRIORITIES[priorityRaw]
      else priority = parseInt(priorityRaw, 10) || 3

      let payload = {}
      if (payloadRaw) {
        try {
          payload = JSON.parse(payloadRaw)
        } catch {
          console.error('Invalid JSON payload')
          process.exit(1)
        }
      }

      const job = enqueue(type, priority, payload)
      console.log(JSON.stringify(job, null, 2))
      break
    }

    case 'status': {
      const stats = getStats()
      console.log(`Total jobs: ${stats.total}`)
      console.log(`Pending:    ${stats.counts.pending}`)
      console.log(`Running:    ${stats.counts.running}`)
      console.log(`Completed:  ${stats.counts.completed}`)
      console.log(`Failed:     ${stats.counts.failed}`)
      console.log(`Dead:       ${stats.counts.dead}`)
      console.log(`Avg time:   ${stats.avgCompletionTime !== null ? stats.avgCompletionTime + 's' : 'N/A'}`)
      console.log(`Fail rate:  ${stats.failureRate}%`)
      break
    }

    case 'list': {
      const statusFilter = process.argv[3] || null
      const jobs = listJobs(statusFilter)
      if (jobs.length === 0) {
        console.log('No jobs found.')
        break
      }
      console.log('ID'.padEnd(38) + 'Type'.padEnd(18) + 'Priority'.padEnd(10) + 'Attempts'.padEnd(10) + 'Status'.padEnd(12) + 'Created')
      console.log('-'.repeat(100))
      for (const job of jobs) {
        console.log(
          job.id.padEnd(38) +
          job.type.padEnd(18) +
          job.priority.toString().padEnd(10) +
          `${job.attempts}/${job.max_attempts}`.padEnd(10) +
          job.status.padEnd(12) +
          job.created_at
        )
      }
      break
    }

    case 'retry-dead': {
      const count = retryDead()
      console.log(`Requeued ${count} dead job(s).`)
      break
    }

    case 'purge': {
      const sub = process.argv[3]
      if (sub === 'completed') {
        const count = purgeCompleted()
        console.log(`Purged ${count} completed job(s).`)
      } else {
        console.error('Usage: node cli.js purge completed')
        process.exit(1)
      }
      break
    }

    default:
      console.log(`
Usage:
  node cli.js enqueue <type> <priority> [payload JSON]
  node cli.js status
  node cli.js list [status]
  node cli.js retry-dead
  node cli.js purge completed
      `)
      process.exit(1)
  }
}

main().catch(err => {
  console.error(err.message)
  process.exit(1)
})
