import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: process.env.SITE_URL || 'https://salary.world360hub.com',
  output: 'static',
  trailingSlash: 'never',
  build: {
    format: 'file',
    inlineStylesheets: 'auto',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/404') && !page.endsWith('/404.html'),
      serialize(item) {
        let url = item.url;
        if (url.endsWith('.html')) {
          url = url.slice(0, -5);
        }
        if (url !== 'https://salary.world360hub.com/' && url.endsWith('/')) {
          url = url.slice(0, -1);
        }
        if (url === 'https://salary.world360hub.com/') {
          url = 'https://salary.world360hub.com';
        }
        return { ...item, url };
      },
    }),
  ],
});
