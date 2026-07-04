const express = require('express')
const path = require('path')
const { enqueue, listJobs, getJob, cancelJob, getStats, retryDead, purgeCompleted } = require('./queue')

function createApp() {
  const app = express()
  app.use(express.json())
  app.use('/dashboard', express.static(path.join(__dirname, 'dashboard')))

  app.post('/jobs', (req, res) => {
    try {
      const { type, priority, payload } = req.body
      if (!type) return res.status(400).json({ error: 'type is required' })
      const job = enqueue(type, priority, payload)
      res.status(201).json(job)
    } catch (err) {
      res.status(400).json({ error: err.message })
    }
  })

  app.get('/jobs', (req, res) => {
    const { status, type } = req.query
    const jobs = listJobs(status || null, type || null)
    res.json(jobs)
  })

  app.get('/jobs/:id', (req, res) => {
    const job = getJob(req.params.id)
    if (!job) return res.status(404).json({ error: 'Job not found' })
    res.json(job)
  })

  app.delete('/jobs/:id', (req, res) => {
    const cancelled = cancelJob(req.params.id)
    if (!cancelled) return res.status(404).json({ error: 'Job not found or not pending' })
    res.json({ status: 'cancelled' })
  })

  app.get('/stats', (req, res) => {
    res.json(getStats())
  })

  app.post('/retry-dead', (req, res) => {
    const count = retryDead()
    res.json({ requeued: count })
  })

  app.post('/purge-completed', (req, res) => {
    const count = purgeCompleted()
    res.json({ purged: count })
  })

  return app
}

module.exports = { createApp }
