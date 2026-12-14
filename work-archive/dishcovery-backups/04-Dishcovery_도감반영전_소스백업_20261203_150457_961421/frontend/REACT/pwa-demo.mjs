import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { request as requestHttp } from 'node:http';
import { createServer } from 'node:https';
import { isIPv4 } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { parseArgs } from 'node:util';

const { values: { host, 'tls-dir': tlsDir, port } } = parseArgs({
  options: {
    host: { type: 'string' },
    'tls-dir': { type: 'string' },
    port: { type: 'string', default: '8443' }
  }
});
if (!isIPv4(host) || host === '0.0.0.0' || !tlsDir) {
  throw new Error('--host에 데모 PC의 IPv4 주소, --tls-dir에 TLS 폴더를 지정해 주세요.');
}

const dist = resolve(import.meta.dirname, '../dist');
const entry = join(dist, 'HTML/index.html');
const [key, cert] = await Promise.all([
  readFile(join(tlsDir, 'server-key.pem')),
  readFile(join(tlsDir, 'server.pem')),
  stat(entry)
]);
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json'
};

function proxyBackend(req, res) {
  const headers = { ...req.headers,
    'x-forwarded-proto': 'https',
    'x-forwarded-for': req.socket.remoteAddress
  };
  const upstream = requestHttp({
    hostname: '127.0.0.1',
    port: 8000,
    method: req.method,
    path: req.url,
    headers
  }, reply => {
    res.writeHead(reply.statusCode, reply.headers);
    reply.pipe(res);
    reply.on('error', () => res.destroy());
  });
  upstream.on('error', () => {
    if (res.headersSent) { res.destroy(); return; }
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error_code: 'BACKEND_UNREACHABLE', message: '데모 PC의 백엔드 연결을 확인해 주세요.' }));
  });
  res.on('close', () => { if (!res.writableFinished) upstream.destroy(); });
  req.pipe(upstream);
}

const server = createServer({ key, cert }, async (req, res) => {
  try {
    if (!req.url?.startsWith('/') || req.url.startsWith('//')) { res.writeHead(400).end(); return; }
    const pathname = decodeURIComponent(new URL(req.url, 'https://dishcovery.local').pathname);
    if (/^\/(?:api|media|health)(?:\/|$)/.test(pathname) || pathname === '/auth/google/callback') {
      proxyBackend(req, res);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    const isAsset = pathname.startsWith('/assets/') || pathname.startsWith('/icons/') || pathname === '/manifest.webmanifest';
    const file = isAsset ? resolve(dist, '.' + pathname) : entry;
    if (!file.startsWith(dist + sep) || (!isAsset && extname(pathname))) { res.writeHead(404).end(); return; }
    const info = await stat(file);
    if (!info.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, {
      'Content-Type': mimeTypes[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'
    });
    if (req.method === 'HEAD') { res.end(); return; }
    await pipeline(createReadStream(file), res);
  } catch (error) {
    if (res.headersSent) { res.destroy(); return; }
    const status = error instanceof URIError ? 400 : error.code === 'ENOENT' ? 404 : 500;
    res.writeHead(status).end();
  }
});
server.listen(Number(port), host, () => console.log(`Dishcovery 데모: https://${host}:${port}`));
