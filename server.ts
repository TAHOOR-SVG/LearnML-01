import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { createTutorApp } from './src/server/apiApp';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = createTutorApp();

  if (!isProduction) {
    const allowedOwnerFiles = new Map<string, string>([
      ['Learnbit-Certificate-Preview.pdf', 'application/pdf'],
      ['Learnbit-Certificate-Preview.png', 'image/png'],
      ['Learnbit-Owner-Review.zip', 'application/zip'],
    ]);
    const ownerDir = path.resolve(process.cwd(), 'owner-review');
    app.get('/__dev/owner-review/:filename', (req, res) => {
      const name = path.basename(String(req.params.filename || ''));
      const mime = allowedOwnerFiles.get(name);
      if (!mime) return res.status(404).type('text/plain').send('Not Found');
      const target = path.join(ownerDir, name);
      if (!fs.existsSync(target)) return res.status(404).type('text/plain').send('Asset missing');
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(target);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res, next) => {
        if (req.method !== 'GET' || req.path.startsWith('/api/')) {
          return next();
        }
        if (path.extname(req.path)) {
          return res.status(404).type('text/plain').send('Not Found');
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Learnbit server listening on http://localhost:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Learnbit server:', err);
  process.exit(1);
});
