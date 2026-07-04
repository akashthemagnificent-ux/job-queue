const { createApp } = require('./api')
const worker = require('./worker')

const PORT = process.env.PORT || 3000

const app = createApp()

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`)
  console.log(`Dashboard at http://localhost:${PORT}/dashboard`)
})

worker.start()
