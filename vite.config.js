import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

function serveProjectAssets() {
  const assetDirs = ['objects', 'sounds', 'videos'];
  const mimeTypes = {
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.mpeg': 'audio/mpeg',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
  };

  return {
    name: 'serve-project-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        const matched = assetDirs.find((dir) => urlPath.startsWith(`/${dir}/`));
        if (!matched) return next();

        const relPath = decodeURIComponent(urlPath.slice(1));
        const fullPath = path.resolve(process.cwd(), relPath);
        if (!fullPath.startsWith(path.resolve(process.cwd(), matched))) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
          return next();
        }
        const ext = path.extname(fullPath).toLowerCase();
        res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
        fs.createReadStream(fullPath).pipe(res);
      });
    },
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(distDir)) return;
      for (const dir of assetDirs) {
        const src = path.resolve(process.cwd(), dir);
        if (fs.existsSync(src)) {
          fs.cpSync(src, path.join(distDir, dir), { recursive: true });
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [serveProjectAssets()],
  server: {
    port: 5173,
    open: false,
  },
});
