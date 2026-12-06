import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { initDatabase, UPLOADS_DIR } from './db.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import wishlistRoutes from './routes/wishlist.js';
import orderRoutes from './routes/orders.js';
import storefrontRoutes from './routes/storefront.js';
import adminRoutes from './routes/admin.js';
import {
  bootstrapAutomationEngine,
  createAutomationRouter,
  createWebhookRouter,
} from './dist-automation/routes.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 5000);
const isLambda = Boolean(
  process.env.NETLIFY ||
    process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT
);

await bootstrapAutomationEngine(!isLambda);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5000',
  'http://localhost:5001',
  'https://next-wear-zeta.vercel.app',
  'https://nextwear-website.netlify.app',
  'https://nextwear-admin.netlify.app',
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : []),
].filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /^https:\/\/[a-z0-9-]+\.(vercel|netlify)\.app$/i.test(origin)
      ) {
        return cb(null, true);
      }
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(cookieParser());

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/images', express.static(path.resolve(process.cwd(), 'public', 'images')));

// API routes
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', brand: 'NEXTWEAR', tagline: 'WEAR THE FUTURE.' });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/storefront', storefrontRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', createWebhookRouter());
app.use('/api/automation', createAutomationRouter());

// Serve production Vite build when running standalone (not inside a serverless function)
const distDir = path.resolve(process.cwd(), 'dist');
if (!isLambda && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/images')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

if (!isLambda) {
  let activeServer = null;
  let retries = 0;

  const startListening = () => {
    const server = app.listen(PORT, () => {
      retries = 0;
      console.log(`NEXTWEAR API server listening on http://localhost:${PORT}`);
    });
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
    server.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE' && retries < 12) {
        retries += 1;
        console.warn(`Port ${PORT} busy during restart, retrying (${retries}/12)...`);
        setTimeout(startListening, 800);
        return;
      }
      console.error('Server listen error:', err);
      process.exit(1);
    });
    activeServer = server;
  };

  startListening();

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
    console.error('Unhandled Promise Rejection:', reason);
  });
}

export default app;
