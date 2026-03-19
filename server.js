import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const PORT = 4173
const ROOT = path.resolve('/Users/zhangyl/Projects/openclaw-office-monitor/public')
const AGENTS_ROOT = '/Users/zhangyl/.openclaw/agents'

function listConfiguredAgents() {
  if (!fs.existsSync(AGENTS_ROOT)) return []
  return fs.readdirSync(AGENTS_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((name) => name !== 'coordinator')
    .sort()
}

function collectSessions() {
  const sessions = []
  const agentDirs = listConfiguredAgents()
  for (const agentName of agentDirs) {
    const file = path.join(AGENTS_ROOT, agentName, 'sessions', 'sessions.json')
    if (!fs.existsSync(file)) continue
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
      for (const [key, value] of Object.entries(parsed || {})) {
        if (!key.startsWith('agent:') || !value || typeof value !== 'object') continue
        sessions.push({
          key,
          updatedAt: value.updatedAt || 0,
          label: agentName,
          displayName: value.origin?.label || key,
          lastChannel: value.lastChannel,
          origin: value.origin || {},
          chatType: value.chatType,
          sessionId: value.sessionId,
          compactionCount: value.compactionCount || 0,
        })
      }
    } catch {}
  }
  sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  return { sessions, configuredAgents: agentDirs }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`)

  if (url.pathname === '/bridge/snapshot') {
    try {
      const { sessions, configuredAgents } = collectSessions()
      const payload = { connected: true, now: Date.now(), configuredAgents, sessionsResult: { sessions } }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' })
      res.end(JSON.stringify(payload))
      return
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ connected: false, error: String(err) }))
      return
    }
  }

  const filePath = url.pathname === '/' ? path.join(ROOT, 'index.html') : path.join(ROOT, url.pathname)
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Not Found')
    return
  }

  const ext = path.extname(filePath)
  const type = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'text/plain; charset=utf-8'
  res.writeHead(200, { 'Content-Type': type })
  fs.createReadStream(filePath).pipe(res)
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`office monitor listening on http://127.0.0.1:${PORT}`)
})
