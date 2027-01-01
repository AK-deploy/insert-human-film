// Shared helpers: the cached Chrome and a tiny static server.
import { readdirSync, existsSync, createReadStream, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { createServer } from 'node:http';
export function chromePath() {
  if (process.env.CHROME) return process.env.CHROME;
  const linux = join(homedir(), '.cache/ms-playwright');
  if (process.platform === 'linux' && existsSync(linux)) {               // where `npx playwright-core install chromium` puts it
    const dir = readdirSync(linux).filter((d) => /^chromium-\d+$/.test(d)).sort().pop(), sub = readdirSync(join(linux, dir)).find((d) => d.startsWith('chrome-linux'));
    return join(linux, dir, sub, 'chrome');
  }
  const cache = join(homedir(), 'Library/Caches/ms-playwright');
  const dir = readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().pop();
  const mac = readdirSync(join(cache, dir)).find((d) => d.startsWith('chrome-mac'));
  const app = readdirSync(join(cache, dir, mac)).find((d) => d.endsWith('.app'));
  return join(cache, dir, mac, app, 'Contents/MacOS', readdirSync(join(cache, dir, mac, app, 'Contents/MacOS'))[0]);
}
export const GPU = process.env.SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.css': 'text/css' };
export function serve(root = resolve('.')) {
  return new Promise((done) => {
    const srv = createServer((req, res) => {
      const p = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!p.startsWith(root) || !existsSync(p) || statSync(p).isDirectory()) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      createReadStream(p).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() }));
  });
}
