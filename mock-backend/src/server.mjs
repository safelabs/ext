import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT ?? 3847);
const reports = [];

const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, reports: reports.length }));
    return;
  }

  if (req.method === 'GET' && req.url === '/v1/reports') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ reports }));
    return;
  }

  if (req.method === 'POST' && req.url === '/v1/reports') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('utf8');

    try {
      const payload = JSON.parse(body);
      const stored = {
        id: randomUUID(),
        receivedAt: new Date().toISOString(),
        payload: {
          ...payload,
          screenshot: payload.screenshot
            ? { ...payload.screenshot, dataUrl: payload.screenshot.dataUrl ? '[truncated]' : undefined }
            : undefined,
        },
      };
      reports.push(stored);
      console.log(`[report] ${payload.reportType} from ${payload.page?.url} (id: ${payload.reportId})`);
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, id: stored.id }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`SafeLabs mock backend listening on http://localhost:${PORT}`);
  console.log(`  POST /v1/reports`);
  console.log(`  GET  /v1/reports`);
  console.log(`  GET  /health`);
});
