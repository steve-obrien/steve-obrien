import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { articleFrontmatterValue } from '../../scripts/lib/article-files.mjs';
import { passageEditor } from './scripts/passage-editor.mjs';

const pages = fileURLToPath(new URL('../../src/pages/', import.meta.url));
const workImages = fileURLToPath(new URL('../../public/images/work-stream/', import.meta.url));

/**
 * Serve the saved reader unchanged. Vite's HTML transformer cannot parse some
 * characters in the bundled scripts and would inject its development client.
 * @param {import('vite').ViteDevServer} server Local authoring server.
 */
function serveStandalone(server) {
	const file = new URL('./Steve-OBrien-Vault.html', import.meta.url);
	/** Match only the named download and leave the editable site to Vite. */
	function serve(request, response, next) {
		if (!['GET', 'HEAD'].includes(request.method) || request.url?.split('?')[0] !== '/Steve-OBrien-Vault.html') return next();
		response.setHeader('Content-Type', 'text/html; charset=utf-8');
		response.setHeader('Cache-Control', 'no-cache');
		createReadStream(file).on('error', next).pipe(response);
	}
	server.middlewares.use(serve);
}

/**
 * The parent site's eager glob reads every manuscript before filtering by status.
 * Keep draft text out of the downloadable HTML as well as out of the reader.
 * @param {string} id Absolute Vite module ID, including any import query.
 * @returns {Promise<string | null>} An empty manuscript for non-public records.
 */
async function excludeDrafts(id) {
	const [path, query] = id.split('?');
	if (!path.startsWith(pages + 'articles/content/') || !path.endsWith('.md') || !new URLSearchParams(query).has('raw')) return null;
	this.addWatchFile(path);
	const status = articleFrontmatterValue(await readFile(path, 'utf8'), 'status');
	return status === 'published' ? null : 'export default "";';
}

/** Use shared, cacheable artwork on the website and embedded assets for the portable reader. */
export default defineConfig(({ mode, isSsrBuild }) => ({
	build: mode === 'pages' ? {
		outDir: isSsrBuild ? 'dist/render' : 'dist/pages',
		assetsDir: 'vault-assets',
		assetsInlineLimit: 0,
	} : { outDir: 'dist/client' },
	// Warm the lazy editor's ProseMirror imports at startup so the first
	// click on Edit cannot trigger a dependency refresh in the reading tab.
	optimizeDeps: {
		include: ['@tiptap/pm/model', '@tiptap/pm/state'],
	},
	server: {
		host: '127.0.0.1',
		allowedHosts: ['terminal.local'],
		fs: {
			allow: ['.', pages + 'articles', pages + 'news/publication.js', pages + 'mantras/mantras.js', pages + 'work-stream/entries.js', workImages],
		},
	},
	plugins: [
		passageEditor(),
		{ name: 'vault-offline-reader', configureServer: serveStandalone },
		{ name: 'vault-public-articles', enforce: 'pre', load: excludeDrafts },
		react(),
		mode !== 'pages' && viteSingleFile(),
	],
}));
