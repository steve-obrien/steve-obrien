import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Last successful Pages deployment before the Vault. Only the temporary
// export is adjusted for its new mount point. Its articles stay frozen too.
const revision = '7e4ea557d89bc4f6574e53b89f60ed9663675f2d';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const source = await mkdtemp(join(tmpdir(), 'steve-previous-site-'));
const output = join(source, 'dist');

/**
 * Adapt root-based URLs in the pinned source before Vite renders both sides
 * of the Vue app. Fail if a future revision changes the expected source.
 * @param {string} file Relative path within the temporary export.
 * @param {string} original Known source text.
 * @param {string} replacement Equivalent text for the old site's subdirectory.
 */
async function adjust(file, original, replacement) {
	const path = join(source, file);
	const text = await readFile(path, 'utf8');
	if (!text.includes(original)) throw new Error('Unexpected archive source in ' + file);
	await writeFile(path, text.replaceAll(original, replacement));
}

try {
	const archive = join(source, 'previous.tar');
	execFileSync('git', ['archive', '--format=tar', '--output=' + archive, revision, '--',
		'index.html', 'CNAME', 'package.json', 'package-lock.json', 'vite.config.js', 'scripts', 'src', 'public',
	], { cwd: root });
	execFileSync('tar', ['-xf', archive], { cwd: source });
	await adjust('vite.config.js', "base: '/',", "base: '/site/',");
	await adjust('src/main.js', '\n\t\troutes,', '\n\t\troutes,\n\t\tbase: import.meta.env.BASE_URL,');
	await adjust('src/cmp/Navbar.vue', 'href="/"', 'href="/site/"');
	await adjust('src/pages/projects/Index.vue', 'href="/course"', 'href="/site/course"');
	await adjust('src/pages/HomePage.vue', ':href="route.to || route.href"', ':href="route.to ? $router.resolve(route.to).href : route.href"');
	execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: source, stdio: 'inherit' });
	execFileSync('npm', ['run', 'build'], { cwd: source, stdio: 'inherit' });

	// Publish only the generated reader. Old routes are accessible to visitors
	// but should never compete with the main site's pages in search results.
	for (const name of await readdir(output, { recursive: true })) {
		if (!name.endsWith('.html')) continue;
		const path = join(output, name);
		const html = await readFile(path, 'utf8');
		await writeFile(path, html.replace('<head>', '<head>\n\t\t<meta name="robots" content="noindex, follow">'));
	}
	for (const name of await readdir(output)) {
		if (['CNAME', 'robots.txt', 'sitemap.xml', 'llms.txt'].includes(name)) continue;
		await cp(join(output, name), join(root, 'dist/site', name), { recursive: true });
	}
	console.log('Preserved the previous site from ' + revision.slice(0, 7) + ' under /site/.');
} finally {
	await rm(source, { recursive: true, force: true });
}
