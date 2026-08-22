const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = 8091; // 换一个新端口避开历史残留问题
const ROOT = __dirname;

// 捕获所有异常防止进程意外退出
process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]', err.message);
});
process.on('unhandledRejection', (err) => {
  console.error('[UNHANDLED REJECTION]', err);
});

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png':  'image/png',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp'
};

const server = http.createServer((req, res) => {
  // 健康检查端点
  if (req.url === '/health' || req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, port: PORT, time: new Date().toISOString() }));
    return;
  }

  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html';

  const filePath = path.join(ROOT, urlPath);

  // 防止路径穿越攻击
  const normalized = path.normalize(filePath);
  if (!normalized.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(normalized, (err, stat) => {
    if (err || !stat.isFile()) {
      // 尝试不带query的路径
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found: ' + urlPath + '\nROOT=' + ROOT);
      return;
    }
    const ext = path.extname(normalized).toLowerCase();
    const headers = {
      'Content-Type': mime[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    };
    res.writeHead(200, headers);
    fs.createReadStream(normalized).pipe(res);
  });
});

// 显式绑定 0.0.0.0，同时兼容 IPv4 localhost / 127.0.0.1
server.listen(PORT, '0.0.0.0', () => {
  const urls = [
    'http://127.0.0.1:' + PORT + '/index.html',
    'http://localhost:' + PORT + '/index.html'
  ];
  console.log('========================================');
  console.log('[TANK SERVER] 启动成功 ✓');
  console.log('  端口:     ' + PORT);
  console.log('  绑定:     0.0.0.0 (IPv4全接口)');
  console.log('  根目录:   ' + ROOT);
  console.log('  访问地址: ');
  urls.forEach(u => console.log('    - ' + u));
  console.log('  健康检查: http://127.0.0.1:' + PORT + '/health');
  console.log('  PID:      ' + process.pid);
  console.log('========================================');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error('[ERROR] 端口 ' + PORT + ' 已被占用，请关闭占用程序或更换端口');
  } else {
    console.error('[SERVER ERROR]', err);
  }
});
