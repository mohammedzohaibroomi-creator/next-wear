import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import fs from 'node:fs';
import path from 'node:path';

const app = express();
const PORT = Number(process.env.ADMIN_PORT || 5001);
const API_TARGET = process.env.STOREFRONT_API_URL || 'http://localhost:5000';

const makeProxy = (mountPath) =>
  createProxyMiddleware({
    target: `${API_TARGET}${mountPath}`,
    changeOrigin: true,
    proxyTimeout: 60000,
    timeout: 60000,
    on: {
      error: (_err, _req, res) => {
        if (!res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              error: 'NEXTWEAR Storefront API is restarting. Retrying momentarily...',
            })
          );
        }
      },
    },
  });

app.use('/api', makeProxy('/api'));
app.use('/uploads', makeProxy('/uploads'));
app.use('/images', makeProxy('/images'));

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

let activeServer = null;
let retries = 0;

function startAdminServer() {
  const server = app.listen(PORT, () => {
    retries = 0;
    console.log(`NEXTWEAR Standalone Admin Portal running at http://localhost:${PORT} (linked to ${API_TARGET})`);
  });
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && retries < 12) {
      retries += 1;
      console.warn(`Admin port ${PORT} busy during restart, retrying (${retries}/12)...`);
      setTimeout(startAdminServer, 800);
      return;
    }
    console.error('Admin server listen error:', err);
    process.exit(1);
  });
  activeServer = server;
}

startAdminServer();

const shutdown = () => {
  if (activeServer) {
    activeServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  } else {
    process.exit(0);
  }
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('unhandledRejection', (reason) => {
  console.error('Admin unhandled rejection:', reason);
});
