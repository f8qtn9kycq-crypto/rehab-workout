import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { exercises } from './src/data/exercises';
import { isBreathingGuideRelated } from './src/data/exerciseBrowseMembership';

const breathingRelatedStatus = {
  name: 'breathing-related-status',
  transformIndexHtml() {
    return [{
      tag: 'meta',
      attrs: {
        name: 'rehab-breathing-related',
        content: exercises.some(isBreathingGuideRelated) ? 'available' : 'empty',
      },
      injectTo: 'head',
    }];
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), breathingRelatedStatus],
  define: {
    __ENTRY_DEMO__: JSON.stringify(mode === 'development' || loadEnv(mode, '.', '').VERCEL_ENV === 'preview'),
  },
}));
