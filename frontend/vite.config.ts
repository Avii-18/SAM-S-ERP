import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

const frontendDir = import.meta.dirname;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, frontendDir, '');
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:5000';
  const disableHmr = process.env.DISABLE_HMR === 'true';

  return {
    root: frontendDir,
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so asset paths resolve consistently in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(frontendDir, 'dist');
          const srcAssets = path.resolve(frontendDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    build: {
      outDir: path.resolve(frontendDir, 'dist'),
      emptyOutDir: true,
    },
    resolve: {
      alias: {
        '@': path.resolve(frontendDir, '.'),
      },
      dedupe: ['three', 'react', 'react-dom'],
    },
    server: {
      port: 5173,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: !disableHmr,
      ws: disableHmr ? false : undefined,
      watch: disableHmr ? null : {},
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        '/auth': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
