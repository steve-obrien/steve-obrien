import { access, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { paths, render } from '../dist/render/render.js';

// Start from the main build so the CV, news archive, public images, domain
// and other existing routes outside the Vault keep their published addresses.
const destination = fileURLToPath(new URL('../../../dist/', import.meta.url));
const client = fileURLToPath(new URL('../dist/pages/', import.meta.url));
const sitemapPath = join(destination, 'sitemap.xml');
const sitemap = await readFile(sitemapPath, 'utf8');
const existing = new Set();
for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) existing.add(new URL(url).pathname);
const extra = [];
const template = (await readFile(join(client, 'index.html'), 'utf8'))
	.replace('<meta name="robots" content="noindex, nofollow" />', '')
	.replace(/href="data:image\/jpeg;base64,[^"]+"/, 'href="/avatar.jpg"');

/**
 * Save both the standard GitHub Pages permalink and its trailing-slash form.
 * Reject unexpected slugs before using the catalogue to construct file paths.
 * @param {string} path Public Vault route.
 * @param {string} html Fully rendered document.
 */
async function savePage(path, html) {
	if (path !== '/' && !/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(path)) throw new Error('Invalid public path ' + path);
	const directory = resolve(destination, '.' + path);
	await mkdir(directory, { recursive: true });
	await writeFile(join(directory, 'index.html'), html);
	if (path !== '/') await writeFile(directory + '.html', html);
}

await access(join(destination, 'avatar.jpg'));
await cp(join(client, 'vault-assets'), join(destination, 'vault-assets'), { recursive: true });
const published = new Set();
for (const path of paths()) {
	if (published.has(path)) throw new Error('Duplicate Vault route ' + path);
	const { head, body } = render(path);
	// Replacement functions keep Markdown examples containing dollar signs literal.
	const html = template.replace(/<title>.*?<\/title>/, /** Insert escaped metadata. */ () => head)
		.replace('<div id="root"></div>', /** Preserve the hydration root. */ () => '<div id="root">' + body + '</div>');
	if (!html.includes('<main ') || !html.includes('rel="canonical"') || html.includes('noindex') || html.includes('/__vault/')) {
		throw new Error('Incomplete public document for ' + path);
	}
	await savePage(path, html);
	// Keep old Now links working with a single canonical Projects page.
	if (path === '/projects') await savePage('/now', html);
	published.add(path);
	if (!existing.has(path)) extra.push('\t<url><loc>https://steve-obrien.com' + path + '</loc></url>');
}
if (extra.length) await writeFile(sitemapPath, sitemap.replace('</urlset>', extra.join('\n') + '\n</urlset>'));
console.log('Published ' + published.size + ' Vault pages alongside the existing website.');
