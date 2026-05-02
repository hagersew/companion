import { defineManifest } from '@crxjs/vite-plugin';

const extensionIcons = {
  '16': 'icons/icon-16.png',
  '32': 'icons/icon-32.png',
  '48': 'icons/icon-48.png',
  '128': 'icons/icon-128.png',
  '256': 'icons/icon-256.png',
} as const;

export default defineManifest({
  manifest_version: 3,
  name: 'Companion',
  version: '1.0.0',
  description: 'Highlight text on any page and get on-device AI explanations.',
  minimum_chrome_version: '138',
  icons: extensionIcons,
  permissions: ['storage'],
  host_permissions: ['<all_urls>'],
  background: {
    service_worker: 'src/background/service-worker.ts',
    type: 'module',
  },
  action: {
    default_title: 'Companion',
    default_icon: extensionIcons,
  },
  content_scripts: [
    {
      matches: ['<all_urls>'],
      js: ['src/content/main.tsx'],
      run_at: 'document_idle',
    },
  ],
});
