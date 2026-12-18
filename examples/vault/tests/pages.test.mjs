import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { paths } from '../dist/render/render.js';

const root = new URL('../../../dist/', import.meta.url);
const origin = 'https://steve-obrien.com';
const routes = new Set(paths());

/**
 * Read an emitted document directly, without browser navigation or a fallback
 * server that could conceal broken article permalinks.
 * @param {string} path Root-relative route.
 * @returns {Promise<string>} The served HTML.
 */
function documentAt(path) {
	return readFile(new URL(path === '/' ? 'index.html' : path.slice(1) + '.html', root), 'utf8');
}

/** Verify every article, nested lesson and section without relying on JavaScript. */
async function checkPages() {
	const sitemap = await readFile(new URL('sitemap.xml', root), 'utf8');
	for (const path of routes) {
		const html = await documentAt(path);
		assert.ok(html.includes('<main ') && html.includes('<h1'), path);
		assert.ok(html.includes('rel="canonical" href="' + origin + path + '"'), path);
		assert.ok(html.includes('href="https://db3.ai/">Build and host your site with <span>db3.ai</span></a>'), path);
		assert.ok(html.includes('class="site-link" href="/site/"'), path);
		assert.ok(!/noindex|\/__vault\/|data-passage=|edit-passage|data:image\//.test(html), path);
		assert.ok(sitemap.includes('<loc>' + (path === '/' ? origin : origin + path) + '</loc>'), path);
		const alternate = await readFile(new URL('.' + path.replace(/\/$/, '') + '/index.html', root), 'utf8');
		assert.ok(html === alternate, path);
		for (const [, target] of html.matchAll(/(?:href|src|srcSet)="(\/[^"]*)"/gi)) {
			const { pathname } = new URL(target, origin);
			if (!routes.has(pathname)) assert.ok(existsSync(new URL('.' + pathname, root)), path + ' → ' + target);
		}
	}
}

/** Ensure a complete release still includes the legacy site and excludes local editor tools. */
async function checkRelease() {
	for (const path of ['/', '/writing', '/articles', '/projects', '/work-stream', '/ai/db3', '/mantras']) {
		assert.ok(routes.has(path), path);
	}
	for (const file of ['cv.html', 'news.html', 'ai-development.html', 'avatar.jpg', 'signature.svg', '404.html', 'robots.txt']) {
		assert.ok(existsSync(new URL(file, root)), file);
	}
	assert.equal((await readFile(new URL('CNAME', root), 'utf8')).trim(), 'steve-obrien.com');
	const assets = new URL('vault-assets/', root);
	for (const name of await readdir(assets)) {
		if (!name.endsWith('.js')) continue;
		const js = await readFile(new URL(name, assets), 'utf8');
		assert.ok(!/\/__vault\/|ProseMirror|passage-tools|I fancy my chances/.test(js), name);
	}
}

/** Confirm that the original site's navigation and assets survive independently of the new reader. */
async function checkPrevious() {
	const previous = await documentAt('/site/index');
	assert.ok(previous.includes('From search data to clear decisions.'));
	assert.ok(previous.includes('/site/assets/') && previous.includes('href="/site/"'));
	for (const path of ['/articles', '/projects', '/mantras', '/work-stream', '/cv']) {
		assert.ok(previous.includes('href="/site' + path + '"'), path);
		const page = await documentAt('/site' + path);
		assert.ok(page.includes('noindex') && !page.includes('/vault-assets/'), path);
	}
	assert.ok((await documentAt('/now')) === (await documentAt('/projects')));
}

test('Vault pages are indexable, linked, and readable without JavaScript', checkPages);
test('The previous site remains browsable under /site/', checkPrevious);
test('The final site keeps the domain, CV and profile assets and excludes authoring tools', checkRelease);
