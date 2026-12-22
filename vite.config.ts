import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const VIRTUAL_FIREBASE_CONFIG_ID = 'virtual:firebase-config';
const RESOLVED_VIRTUAL_FIREBASE_CONFIG_ID = '\0' + VIRTUAL_FIREBASE_CONFIG_ID;

function firebaseConfigPlugin() {
  return {
    name: 'pocketpilot-firebase-config',
    resolveId(id: string) {
      if (id === VIRTUAL_FIREBASE_CONFIG_ID) {
        return RESOLVED_VIRTUAL_FIREBASE_CONFIG_ID;
      }
      return null;
    },
    load(id: string) {
      if (id === RESOLVED_VIRTUAL_FIREBASE_CONFIG_ID) {
        const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
        let cfg: Record<string, unknown> = {};
        if (fs.existsSync(cfgPath)) {
          try {
            cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
          } catch {
            cfg = {};
          }
        }
        return `export default ${JSON.stringify(cfg)};`;
      }
      return null;
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), firebaseConfigPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
