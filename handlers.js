function getHandler(type) {
  switch (type) {
    case 'email': return handleEmail
    case 'resize-image': return handleResizeImage
    case 'generate-report': return handleGenerateReport
    case 'send-webhook': return handleSendWebhook
    default: throw new Error(`Unknown job type: ${type}`)
  }
}

function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min + 1) + min)
}

function shouldFail() {
  return Math.random() < 0.2
}

async function handleEmail(payload) {
  const delay = randomDelay(1000, 3000)
  await new Promise(r => setTimeout(r, delay))
  if (shouldFail()) throw new Error('Email send failed: SMTP connection refused')
  return { sent: true, recipient: payload.to || 'unknown' }
}

async function handleResizeImage(payload) {
  const delay = randomDelay(1000, 3000)
  await new Promise(r => setTimeout(r, delay))
  if (shouldFail()) throw new Error('Image resize failed: corrupt file data')
  return { width: payload.width || 800, height: payload.height || 600 }
}

async function handleGenerateReport(payload) {
  const delay = randomDelay(1000, 3000)
  await new Promise(r => setTimeout(r, delay))
  if (shouldFail()) throw new Error('Report generation failed: database timeout')
  return { reportId: Date.now(), format: payload.format || 'pdf' }
}

async function handleSendWebhook(payload) {
  const delay = randomDelay(1000, 3000)
  await new Promise(r => setTimeout(r, delay))
  if (shouldFail()) throw new Error('Webhook delivery failed: HTTP 500')
  return { delivered: true, url: payload.url || 'unknown' }
}

module.exports = { getHandler }
