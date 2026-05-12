/**
 * Kaser Telegram Bot Worker
 * ==========================
 * Lightweight HTTP server that receives listing notifications from kaser.js
 * and sends them to the Telegram group.
 * 
 * Usage:  node telegram-worker.js
 * Runs on: http://localhost:3001
 * 
 * To deploy for free:  https://render.com  (paste this file as a Web Service)
 */

const http = require('http')
const https = require('https')

const BOT_TOKEN  = '8605879314:AAFtDzYPLHPdeFmi_YHLaWiKZQTI-Q2eA2o'
const CHAT_ID    = '-1003743770243'
const SITE_URL   = process.env.SITE_URL || 'https://kaser5.com'
const PORT       = process.env.PORT || 3001

function sendTelegram(message) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      chat_id: CHAT_ID,
      text: message,
      disable_web_page_preview: false
    })
    const req = https.request({
      hostname: 'api.telegram.org',
      path: `/bot${BOT_TOKEN}/sendMessage`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    }, res => {
      let data = ''
      res.on('data', c => data += c)
      res.on('end', () => resolve(JSON.parse(data)))
    })
    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

function formatNewListing(r) {
  const price = r.price || r.current_price || 0
  return `🚨 إعلان جديد في كاسر!
📦 القطعة: ${r.title || 'بدون عنوان'}
✨ الحالة: ${r.condition || 'مستعمل'}
💰 السعر: ${Number(price).toLocaleString()} ريال

🔗 رابط الشراء: ${SITE_URL}/item?id=${r.id}`
}

function formatPriceDrop(r, oldPrice) {
  const newPrice = r.price || r.current_price || 0
  return `🔥 تحديث سعر خرافي!
القطعة: ${r.title || 'بدون عنوان'}
📉 السعر القديم: ❌ ${Number(oldPrice).toLocaleString()} ريال
💸 السعر الجديد: ✅ ${Number(newPrice).toLocaleString()} ريال!

الحق عليها قبل تطير! 🏃‍♂️💨
🔗 الرابط: ${SITE_URL}/item?id=${r.id}`
}

const server = http.createServer((req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }

  if (req.method !== 'POST' || req.url !== '/api/telegram') {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ error: 'not found' }))
  }

  let body = ''
  req.on('data', c => body += c)
  req.on('end', async () => {
    try {
      const { type, record, old_record } = JSON.parse(body)

      let message = ''
      if (type === 'new_listing') {
        message = formatNewListing(record)
      } else if (type === 'price_drop') {
        const oldPrice = old_record?.price || 0
        if (Number(record?.price || 0) >= Number(oldPrice)) {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ skipped: true, reason: 'price not decreased' }))
        }
        message = formatPriceDrop(record, oldPrice)
      } else {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        return res.end(JSON.stringify({ error: 'unknown type' }))
      }

      const result = await sendTelegram(message)
      console.log(`[${new Date().toISOString()}] Sent ${type}:`, result.ok ? 'OK' : 'FAIL', result)
      res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(result))
    } catch (err) {
      console.error('[ERROR]', err)
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: err.message }))
    }
  })
})

server.listen(PORT, () => {
  console.log(`🤖 Kaser Telegram Bot Worker running on http://localhost:${PORT}`)
  console.log(`   Group: ${CHAT_ID}`)
  console.log(`   Site:  ${SITE_URL}`)
  console.log(`   Endpoint: POST /api/telegram`)
})
