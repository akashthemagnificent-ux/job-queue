# Job Queue System

A SQLite-backed job queue with worker, REST API, CLI, and web dashboard.

## Install

```bash
npm install
```

## Start Worker & API (together)

```bash
node index.js
```

## Start Separately

```bash
# Terminal 1 - API server
PORT=3000 node -e "
const { createApp } = require('./api');
const app = createApp();
app.listen(process.env.PORT || 3000, () => console.log('API on ' + (process.env.PORT || 3000)));
"

# Terminal 2 - Worker
node -e "require('./worker').start()"
```

## CLI Usage

```bash
# Enqueue a job
node cli.js enqueue email normal '{"to":"user@example.com"}'
node cli.js enqueue resize-image critical '{"width":800,"height":600}'
node cli.js enqueue generate-report low '{"format":"csv"}'
node cli.js enqueue send-webhook high '{"url":"https://hook.example.com"}'

# Show status counts
node cli.js status

# List jobs (optional status filter)
node cli.js list
node cli.js list completed
node cli.js list failed

# Requeue dead jobs
node cli.js retry-dead

# Purge completed jobs
node cli.js purge completed
```

## API

| Method | Path | Description |
|--------|------|-------------|
| POST | /jobs | Enqueue job |
| GET | /jobs | List jobs (?status=&type=) |
| GET | /jobs/:id | Get job details |
| DELETE | /jobs/:id | Cancel pending job |
| GET | /stats | Status counts & metrics |
| POST | /retry-dead | Requeue dead jobs |
| POST | /purge-completed | Delete completed jobs |

## Dashboard

Open `http://localhost:3000/dashboard` in a browser.
