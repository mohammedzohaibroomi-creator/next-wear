import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import fs from 'node:fs';
import path from 'node:path';

const app = express();
const PORT = Number(process.env.ADMIN_PORT || 5001);
const API_TARGET = process.env.STOREFRONT_API_URL || 'http://localhost:5000';

// Proxy shared backend API, uploaded media, and product images from the NEXTWARE backend
app.use('/api', createProxyMiddleware({ target: `${API_TARGET}/api`, changeOrigin: true }));
app.use('/uploads', createProxyMiddleware({ target: `${API_TARGET}/uploads`, changeOrigin: true }));
app.use('/images', createProxyMiddleware({ target: `${API_TARGET}/images`, changeOrigin: true }));

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`NEXTWARE Standalone Admin Portal running at http://localhost:${PORT} (linked to ${API_TARGET})`);
});
