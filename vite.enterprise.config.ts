import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

function serveEnterpriseRootPlugin(): Plugin {
  return {
    name: 'serve-enterprise-root',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/' || req.url === '/index.html') {
          req.url = '/enterprise.html';
        }
        next();
      });
    },
  };
}

// Standalone Web-Based Enterprise Management System config (separate from APK dist/)
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), serveEnterpriseRootPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5174,
    strictPort: false,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4174,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist-enterprise',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        enterprise: resolve(__dirname, 'enterprise.html'),
      },
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'zustand'],
          'three-vendor': ['three', '@react-three/fiber'],
          'supabase-vendor': ['@supabase/supabase-js'],
        },
      },
    },
  },
});
