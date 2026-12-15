const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');

async function serveGame(port = 0) {
  const root = path.resolve(__dirname, '../../game');
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.css': 'text/css',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.wav': 'audio/wav',
  };
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const name = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      const file = path.resolve(root, '.' + name);
      if (!file.startsWith(root + path.sep) || !['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(403).end();
        return;
      }
      const stat = await fs.promises.stat(file);
      if (!stat.isFile()) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        'Content-Type': types[path.extname(file)] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') res.end();
      else
        fs.createReadStream(file)
          .on('error', () => res.destroy())
          .pipe(res);
    } catch {
      if (!res.headersSent) res.writeHead(404);
      res.end();
    }
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return { url: 'http://127.0.0.1:' + server.address().port + '/index.html', close: () => server.close() };
}
module.exports = { serveGame };

// Keep the local origin stable so careers survive between play sessions.
if (require.main === module) {
  (async () => {
    const url = 'http://127.0.0.1:8137/';
    try {
      await serveGame(8137);
      console.log('Hollow Point is running at ' + url + '  Press Ctrl+C to stop.');
    } catch (err) {
      if (err.code !== 'EADDRINUSE') throw err;
      const page = await fetch(url, {signal:AbortSignal.timeout(2500)});
      if (!(await page.text()).includes('<title>Hollow Point</title>')) throw err;
    }
    if (process.argv.includes('--open') && process.platform === 'win32') {
      require('node:child_process').spawn('explorer.exe',[url],{stdio:'ignore',windowsHide:true}).unref();
    }
  })().catch(err => { console.error(err.message); process.exitCode = 1; });
}
