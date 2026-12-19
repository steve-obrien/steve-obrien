import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Editor } from '@tiptap/core';
import { passageExtensions, passageValue } from '../src/passageDocument.js';
import { loadArticle } from '../src/articleDocument.js';
import { insertBlock } from '../src/blockCommands.js';
import { vaultHref } from '../src/navigation.js';
import { createServer } from 'vite';
import { articleFrontmatterValue, articleSlugFromRelativePath, listArticleFiles } from '../../../scripts/lib/article-files.mjs';
import { mantras } from '../../../src/pages/mantras/mantras.js';
import { workEntries } from '../../../src/pages/work-stream/entries.js';

// Transform exactly the same JSX, Markdown glob and local images as the app.
// No HTTP listener, file watching, WebSocket server or browser is needed.
const vite = await createServer({
	server: { middlewareMode: true, hmr: false, ws: false, watch: null },
	optimizeDeps: { noDiscovery: true },
	appType: 'custom',
});

/** Release Vite's transform resources even if an assertion fails. */
async function close() {
	await vite.close();
}
after(close);

const { library, listedArticles, articles, readerLink, workText } = await vite.ssrLoadModule('/src/library.js');
const { collections, currentWork, pages } = await vite.ssrLoadModule('/src/archive.js');
const { markdown, letterMarkdown } = await vite.ssrLoadModule('/src/markdown.js');
const { ReadingRoom, NewWriting } = await vite.ssrLoadModule('/src/ReadingRoom.jsx');
const { Discography, CompanyHistory } = await vite.ssrLoadModule('/src/History.jsx');
const { readRoute, Story, VaultGrid, ProjectIndex } = await vite.ssrLoadModule('/src/App.jsx');
const { default: notes } = await vite.ssrLoadModule('/writing/sections.json');
const routes = new Set(['#vault']);
const rendered = new Map();
for (const section of [...collections, ...pages, ...library]) {
	routes.add('#' + section.id);
	for (const item of section.items) {
		if (item.id) routes.add('#' + section.id + '/' + item.id);
	}
}

/**
 * Render an archive page with its normal data and optional filter string.
 * @param {object} section Owning collection.
 * @param {object} [item] Article, mantra or note wrapper.
 * @param {string} [query] Optional project or format filter.
 * @returns {string} Static HTML used for content and link checks.
 */
function render(section, item, query = '') {
	const filters = new URLSearchParams(query);
	return renderToStaticMarkup(createElement(ReadingRoom, { section, item, filters }));
}

for (const section of library) {
	rendered.set('#' + section.id, render(section));
	for (const item of section.items) {
		rendered.set('#' + section.id + '/' + item.id, render(section, item));
	}
}
for (const section of collections) {
	if (section.id === 'writing') rendered.set('#writing', render(section));
}

/** Both book covers link to the relevant reading page before the article list. */
function checkWriting() {
	const shelf = rendered.get('#writing').split('class="article-list"')[0].split('aria-label="Books"')[1];
	assert.ok(shelf.includes('href="#mantras"') && shelf.includes('Building teams &amp; companies'));
	assert.ok(shelf.includes('An engineer’s perspective'));
	assert.ok(shelf.includes('href="#brains/intelligence"') && shelf.includes('Human, Artificial and Future Intelligence'));
	assert.equal(shelf.match(/<img /g)?.length, 2);
}

/** Protect the distinction between projects in progress and personal history. */
function checkHome() {
	const html = renderToStaticMarkup(createElement(VaultGrid));
	const [latest, gallery] = html.split('id="vault-heading"');
	assert.doesNotMatch(latest, /Latest|What I’m working on|now-heading|marketing-heading|>Marketing</);
	const [opening, projects] = latest.split('class="wrap ventures"');
	const [marketing, books] = projects.split('class="wrap home-books"');
	assert.equal(opening.match(/class="cover venture /g)?.length, 1);
	assert.ok(opening.includes('class="cover venture db3"'));
	assert.ok(opening.includes('srcSet="' + currentWork[0].panorama + '"'));
	assert.ok(opening.includes('<h2 class="cover-title">Your AI software team.</h2>'));
	assert.ok(opening.includes('Build, secure and scale your apps. <span>On our servers or yours.</span>'));
	assert.ok(opening.includes('<code>db3 deploy</code>'));
	assert.ok(opening.includes('<span class="sr-only">Vibe coding for grown-ups. An AI infrastructure platform for builders.</span>'));
	assert.ok(opening.includes('aria-label="Pause db3 taglines"'));
	assert.doesNotMatch(opening, /Build an app with AI|Run it with AI|Secure it with AI/);
	assert.ok(marketing.includes('class="cover venture growthscout"'));
	assert.ok(marketing.includes('A search engine marketing expert AI'));
	assert.ok(marketing.includes('Built with db3.ai'));
	assert.ok(marketing.includes('class="cover venture flex"'));
	assert.ok(marketing.includes('Digital marketing for construction and home improvement'));
	assert.doesNotMatch(books, />Books<\/h[1-6]>/);
	assert.ok(books.includes('aria-label="Books"'));
	assert.equal(books.match(/<h2>/g)?.length, 2);
	assert.equal(books.match(/class="book-feature"/g)?.length, 2);
	assert.ok(books.includes('href="#mantras"') && books.includes('Building teams &amp; companies'));
	assert.ok(books.includes('href="#brains/intelligence"') && books.includes('Human, Artificial and Future Intelligence'));
	const recent = gallery.split('aria-label="From the archive"')[1].split('</aside>')[0];
	assert.ok(recent.includes('href="#articles/') && recent.includes('href="#work-stream/'));
	assert.ok(!recent.includes('href="#mantras"'));
	assert.equal(latest.match(/class="cover venture /g)?.length, 3);
	assert.deepEqual(Array.from(currentWork, projectHref), ['#ai/db3', 'https://growthscout.io/', 'https://flex-digital.net/']);
	/** Compare the public destinations independently of their visual treatment. */
	function projectHref(project) {
		return project.href;
	}
	const images = new Set();
	for (const project of currentWork) {
		const link = latest.split('href="' + project.href + '"')[1]?.split('</a>')[0];
		assert.ok(link?.includes('src="' + project.cover + '"'), project.title + ' illustration');
		assert.ok(link.includes('src="' + renderToStaticMarkup(project.logo) + '"'), project.title + ' mark');
		if (project.panorama) {
			assert.ok(link.includes('class="platform-brand"') && link.includes('>' + project.title + '</span>'));
		} else {
			assert.ok(link.includes('<h2 class="cover-title">' + project.title + '</h2>'));
		}
		assert.ok(link.includes(renderToStaticMarkup(project.buildLine || project.line)));
		images.add(project.cover);
	}
	assert.equal(images.size, 3);
	assert.ok(!latest.includes('New Icon'));
	assert.ok(gallery.includes('href="#about/new-icon"') && gallery.includes('Past work'));
	for (const section of collections) assert.ok(gallery.includes('href="#' + section.id + '"'), section.title);
}

/** Follow the cover to Steve's credited words, then to the product, even in the offline reader. */
function checkDb3Story() {
	const [collection, story] = currentWork[0].href.slice(1).split('/');
	/** Locate the collection by the same key used for the page fragment. */
	function matchesSection(section) {
		return section.id === collection;
	}
	/** Ignore secondary links to this project elsewhere in the archive. */
	function matchesStory(item) {
		return item.id === story;
	}
	const section = collections.find(matchesSection);
	const item = section.items.find(matchesStory);
	const html = renderToStaticMarkup(createElement(Story, { section, item }));
	assert.ok(html.includes('class="wordmark"') && html.includes('alt="db3.ai"'));
	assert.equal(item.kind, currentWork[0].kind);
	assert.ok(html.includes(renderToStaticMarkup(item.kind)));
	assert.ok(html.includes('href="' + item.reflection.href + '"') && html.includes('Steve · Later reflection'));
	const quote = html.indexOf(renderToStaticMarkup(item.reflection.comment.quote));
	const start = html.indexOf('class="software-team"');
	const end = html.indexOf('</section>', start);
	assert.ok(start > 0 && end > start && end < quote);
	const team = html.slice(start, end);
	assert.ok(team.includes('<h2 id="software-team-heading">Your AI software team</h2>'));
	assert.doesNotMatch(team, /team-portrait|<img|ai-byline|Written by Steve’s AI/);
	const blocks = [...item.roles, ...item.layers];
	const titles = [
		'AI Developer', 'AI Test Engineer', 'AI DevOps Engineer', 'AI Security Engineer',
		'Your app', 'db3 Cloud', 'db3 Framework',
	];
	assert.equal(item.roles.length, 4);
	assert.equal(blocks.length, titles.length);
	const roles = team.indexOf('<ul class="team-roles">');
	const layers = team.indexOf('<ol class="team-layers">');
	assert.ok(roles > 0 && layers > roles);
	const fields = new Set(['ai/db3']);
	let previous = roles;
	for (const [index, title] of titles.entries()) {
		const { slug } = blocks[index];
		const heading = team.indexOf(title + '</h3>');
		assert.ok(heading > previous, title);
		assert.equal(heading < layers, index < item.roles.length, title);
		assert.ok(!fields.has(slug) && typeof notes[slug] === 'string', slug);
		fields.add(slug);
		if (notes[slug]) {
			const copy = '</h3><div class="section-copy">' + markdown.render(notes[slug]) + '</div>';
			assert.ok(team.startsWith(title + copy, heading), slug);
		}
		previous = heading;
	}
	const letter = html.slice(end, html.indexOf('class="reflection"'));
	assert.equal(typeof notes['ai/db3'], 'string');
	if (notes['ai/db3']) {
		assert.ok(letter.includes('<h2 id="letter-heading">What is Db3?</h2>'));
		assert.ok(letter.includes('<p class="letter-byline">Steve O’Brien</p>'));
		assert.ok(letter.includes(letterMarkdown.render(notes['ai/db3'])));
		assert.equal(letterMarkdown.render("you'd"), "<p>you'd</p>\n");
		assert.doesNotMatch(letter, /ai-byline|Edited with AI|Written by Steve’s AI/);
	} else {
		assert.ok(!letter.includes('letter-heading'));
	}
	const visit = html.indexOf('href="https://db3.ai/"');
	assert.ok(quote >= 0 && visit > quote && html.indexOf('class="story-image"') > visit);
	assert.ok(!html.includes('product-overview'));
	assert.ok(html.includes('href="https://db3.ai/">Build your app with db3.ai') && html.includes('db3 Cloud · AI work notes'));
}

/** Ensure the official band records stay linked, complete and independent of the photo carousel. */
function checkReleases() {
	const band = collections.find(isMusic).items[0];
	/** Identify the Vault's music collection without relying on its position. */
	function isMusic(section) {
		return section.id === 'music';
	}
	assert.equal(band.id, 'in-extremis');
	assert.ok(band.photos.length > 1);
	const html = renderToStaticMarkup(createElement(Discography, { records: band.releases }));
	const expected = [
		['Torrent', 'EP', 2001, 5, '40WNjGNm1tlpE1HuBRERDM'],
		['Killing Time', 'EP', 2004, 6, '7Ismc9FtxGBqeXh1wrqP1R'],
		['Somewhere but Here', 'Album', 2013, 13, '6xU31F6NtKoZ1CDe6JqZFP'],
	];
	assert.equal(band.releases.length, expected.length);
	const links = new Set();
	for (const [index, record] of band.releases.entries()) {
		const [title, format, year, count, id] = expected[index];
		assert.deepEqual([record.title, record.format, record.year, record.tracks.length], [title, format, year, count]);
		assert.ok(html.includes('href="https://open.spotify.com/album/' + id + '"'));
		assert.ok(html.includes('src="' + record.image + '"'));
		const note = notes['music/in-extremis/' + record.id];
		if (note) assert.ok(html.includes(markdown.render(note)));
		for (const [name, duration, url] of record.tracks) {
			assert.match(url, /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}$/);
			assert.ok(html.includes('href="' + url + '"'));
			assert.match(duration, /^\d+:[0-5]\d$/);
			if (title === 'Killing Time') assert.notEqual(name, title);
			links.add(url);
		}
	}
	assert.equal(links.size, 24);
}

/** Keep New Icon in past work and About with one shared personal story. */
function checkCompany() {
	const sections = Object.fromEntries([...collections, ...pages].map(sectionEntry));
	/** Use the same route identifiers as the main archive. */
	function sectionEntry(section) {
		return [section.id, section];
	}
	/** Match the history article or its canonical cross-link. */
	function isHistory(item) {
		return item.id === 'new-icon' || item.href === '#about/new-icon';
	}
	const company = sections.about.items.find(isHistory);
	assert.ok(sections.projects.items.some(isHistory));
	assert.ok(!sections.projects.active.some(isHistory));
	const html = renderToStaticMarkup(createElement(CompanyHistory, { company }));
	assert.ok(html.includes('Sale to Linebreak') && html.includes('17 April 2025'));
	assert.equal(html.includes('Selected work'), company.projects.length > 0);
	for (const project of company.projects) assert.ok(html.includes(project.href));
}

/** Keep the three current products and both books ahead of older projects. */
function checkProjects() {
	const [active, archive] = renderToStaticMarkup(createElement(ProjectIndex)).split('>Other projects</h2>');
	for (const href of ['#ai/growthscout', '#ai/db3', 'https://flex-digital.net/', '#mantras', '#brains/intelligence']) {
		assert.ok(active.includes('href="' + href + '"'), href);
	}
	assert.ok(active.includes('A search engine marketing expert AI') && active.includes('Built with db3.ai'));
	assert.ok(active.includes(renderToStaticMarkup(currentWork[0].line)));
	assert.ok(active.includes(renderToStaticMarkup(currentWork[0].credit)));
	assert.ok(active.includes('Building teams &amp; companies') && active.includes('Human, Artificial and Future Intelligence'));
	assert.ok(archive.includes('#projects/chalkboard') && archive.includes('#about/new-icon'));
	assert.equal(readRoute(new URL('https://steve-obrien.com/#now')).section.id, 'projects');
}

/** Keep collection descriptions linked to the exact source paragraph the editor updates. */
function checkExcerpts() {
	const manuscripts = new Map();
	for (const article of articles) manuscripts.set(article.slug, article);
	for (const piece of mantras) manuscripts.set(piece.slug, piece);
	for (const section of [...collections, ...pages]) {
		assert.equal(section.intro, undefined);
		for (const item of section.items) {
			assert.equal(item.body, undefined);
			for (const excerpt of [item, item.excerpt]) {
				if (!excerpt?.summary) continue;
				const { slug, field } = excerpt.sourceField;
				let text = manuscripts.get(slug);
				for (const key of field.split('.')) text = text[key];
				assert.equal(excerpt.summary, text, slug);
			}
		}
	}
}

/** The db3 cover has a fixed paper tile, including for readers in dark mode. */
async function checkDb3Contrast() {
	const svg = await readFile(new URL('../src/images/db3.svg', import.meta.url), 'utf8');
	assert.doesNotMatch(svg, /prefers-color-scheme/);
	assert.match(svg, /<g fill="#111825"/);
	assert.match(svg, /<path fill="#ff3b30"/);
}

/** The tab portrait must work when the standalone reader has no access to the source folder. */
async function checkFavicon() {
	const html = await readFile(new URL('../Steve-OBrien-Vault.html', import.meta.url), 'utf8');
	const portrait = await readFile(new URL('../src/images/me.jpeg', import.meta.url));
	const icon = html.match(/<link rel="icon"[^>]+href="data:image\/jpeg;base64,([^"]+)"/);
	assert.ok(icon, 'The standalone Vault must embed the portrait favicon');
	assert.deepEqual(Buffer.from(icon[1], 'base64'), portrait);
}

/** Check the downloadable file itself, including content hidden outside the current route. */
async function checkExclusions() {
	const html = await readFile(new URL('../Steve-OBrien-Vault.html', import.meta.url), 'utf8');
	const drafts = new URL('../writing/ai-drafts/', import.meta.url);
	assert.ok(!/newicon\.net\/work\/(airbus-oleo-measurement-app|earswitch-software-development)/i.test(html),
		'Omit the retired New Icon project links from the reader and search index');
	// The author's private comparison drafts are deliberately absent from the public repository.
	for (const name of existsSync(drafts) ? await readdir(drafts) : []) {
		if (!name.endsWith('.md')) continue;
		const text = await readFile(new URL(name, drafts), 'utf8');
		assert.ok(!html.includes(text.trim().split('\n')[0]), name);
	}
	for (const fragment of ['I fancy my chances', 'an instrument neither of us', 'What exactly did I measure',
		'try learning to play the guitar', '/__vault/passage', 'edit-passage', 'data-passage',
		'passage-tools', 'passage-surface', 'ProseMirror', 'Markdown source']) {
		assert.ok(!html.includes(fragment), fragment);
	}
}

/**
 * Tiptap nests emphasis inside a link, even when the source wrote the
 * emphasis outside. Canonicalise only that equivalent ordering.
 * @param {string} text Original or re-serialised Markdown block.
 * @returns {string} Rendered HTML including URLs and significant whitespace.
 */
function readerMarkup(text) {
	return markdown.render(text).replace(/<(em|strong)>(<a [^>]+>)([^<]+)<\/a><\/\1>/g, '$2<$1>$3</$1></a>');
}

/** Create an unmounted Tiptap editor with the same schema used in the browser. */
function testEditor() {
	return new Editor({ element: null, extensions: passageExtensions(), content: { type: 'doc', content: [{ type: 'paragraph' }] } });
}

/** Check the actual body of every published article, including media and fenced code. */
function checkWholeArticles() {
	const editor = testEditor();
	try {
		for (const article of articles) {
			const body = article.body.replaceAll('\r\n', '\n');
			const baseline = loadArticle(editor, body);
			baseline.check();
			editor.commands.insertContent({ type: 'text', text: 'Edit ' });
			assert.equal(passageValue(editor, baseline, body, true), 'Edit ' + body, article.slug);
		}
		const text = 'Opening.\n\n[Read more][story]\n\n[story]: https://example.org/story';
		const baseline = loadArticle(editor, text);
		editor.commands.insertContent({ type: 'text', text: 'Edit ' });
		assert.equal(passageValue(editor, baseline, text, true), 'Edit ' + text);
	} finally {
		editor.destroy();
	}
}

/** Verify a caret inserts a new item, while partial and multi-block selections wrap only their text. */
function checkLists() {
	const editor = testEditor();
	try {
		const text = 'Before. Item. After.\n\nEnd.';
		let baseline = loadArticle(editor, text);
		editor.commands.setTextSelection(8);
		insertBlock(editor, 'bulletList', 'toggleBulletList');
		assert.equal(editor.state.selection.$from.parent.textContent, '');
		editor.commands.insertContent({ type: 'text', text: 'New' });
		assert.equal(passageValue(editor, baseline, text, true), 'Before.\n\n- New\n\nItem. After.\n\nEnd.');
		baseline = loadArticle(editor, text);
		editor.commands.setTextSelection({ from: 9, to: 14 });
		insertBlock(editor, 'orderedList', 'toggleOrderedList');
		assert.equal(passageValue(editor, baseline, text, true), 'Before.\n\n1. Item.\n\nAfter.\n\nEnd.');
		const multi = 'Before. **First**\n\nSecond. After.';
		baseline = loadArticle(editor, multi);
		editor.commands.setTextSelection({ from: 9, to: 23 });
		insertBlock(editor, 'bulletList', 'toggleBulletList');
		assert.equal(passageValue(editor, baseline, multi, true), 'Before.\n\n- **First**\n- Second.\n\nAfter.');
	} finally {
		editor.destroy();
	}
}

/** Exercise the real editor schema and serializer for each published prose block. */
function checkMarkdown() {
	const editor = testEditor();
	try {
		const empty = editor.state.doc;
		for (const article of articles) {
			const lines = article.body.split(/\r?\n/);
			for (const token of markdown.parse(article.body, {})) {
				if (token.level !== 0 || token.nesting !== 1 || !token.map) continue;
				const text = lines.slice(...token.map).join('\n');
				if (text.startsWith('::')) continue;
				editor.commands.setContent(text, { contentType: 'markdown' });
				editor.state.doc.check();
				const output = passageValue(editor, empty, '', true);
				assert.equal(readerMarkup(output), readerMarkup(text), article.slug + ' line ' + (token.map[0] + 1));
				assert.equal(passageValue(editor, editor.state.doc, text, true), text, 'Unchanged Markdown');
			}
		}
	} finally {
		editor.destroy();
	}
}

/** Independently compare the published file list to the actual series routes. */
async function checkArticles() {
	const folder = new URL('../../../src/pages/articles/content/', import.meta.url);
	const bundle = await readFile(new URL('../Steve-OBrien-Vault.html', import.meta.url), 'utf8');
	const publicSlugs = [];
	for (const path of await listArticleFiles(fileURLToPath(folder))) {
		const raw = await readFile(new URL(path, folder), 'utf8');
		const slug = articleFrontmatterValue(raw, 'slug') || articleSlugFromRelativePath(path);
		if (articleFrontmatterValue(raw, 'status') !== 'published') {
			assert.ok(!rendered.has('#articles/' + slug));
			const title = articleFrontmatterValue(raw, 'title');
			if (title) assert.ok(!bundle.includes('title: ' + title), 'Draft frontmatter found for ' + slug);
			continue;
		}
		publicSlugs.push(slug);
		const html = rendered.get('#articles/' + slug);
		assert.ok(html?.includes(renderToStaticMarkup(articleFrontmatterValue(raw, 'title'))), slug);
		assert.ok(!/::ArticleYouTube|::: @figure|sbb-itb-/.test(html), slug);
		assert.equal(html.match(/<pre\b/g)?.length || 0, raw.match(/^\x60{3}\w/gm)?.length || 0, slug);
	}
	assert.equal(articles.length, publicSlugs.length);
	assert.equal((rendered.get('#articles').match(/class="listing"/g) || []).length, listedArticles.length);
	for (const lesson of articles) {
		if (!lesson.parent) continue;
		const overview = rendered.get('#articles/' + lesson.parent);
		assert.ok(overview?.includes('href="#articles/' + lesson.slug + '"'), lesson.slug);
	}
}

/** Verify every numbered piece including all supplementary points and credits. */
function checkMantras() {
	const contents = rendered.get('#mantras');
	for (const mantra of mantras) {
		const url = '#mantras/' + mantra.slug;
		const page = rendered.get(url);
		assert.ok(contents.includes('href="' + url + '"'), url);
		for (const line of [mantra.title, ...mantra.body, ...(mantra.points || [])]) {
			assert.ok(page.includes(renderToStaticMarkup(line)), url);
		}
		for (const link of mantra.links || []) {
			assert.ok(page.includes(readerLink(link.href)) && page.includes(renderToStaticMarkup(link.label)), url);
		}
	}
}

/** Check all public project notes, diagram details and attributed comments. */
function checkNotes() {
	assert.equal(rendered.get('#work-stream').match(/class="ai-byline compact"/g)?.length, workEntries.length);
	assert.ok(renderToStaticMarkup(createElement(NewWriting)).includes('Steve’s AI'));
	for (const note of workEntries) {
		const url = '#work-stream/' + note.slug;
		const page = rendered.get(url);
		assert.ok(rendered.get('#work-stream').includes('href="' + url + '"'), url);
		const beforeTitle = page.split('<h1>')[0];
		assert.ok(beforeTitle.includes('Written by Steve’s AI') && beforeTitle.includes('class="ai-byline"'), url);
		for (const line of [note.title, note.summary, ...workText(note), ...note.projects, ...(note.technicalTags || [])]) {
			assert.ok(page.includes(renderToStaticMarkup(line)), url + ' missing ' + line.slice(0, 35));
		}
		for (const highlight of note.highlights || []) {
			if (highlight.comment) assert.ok(page.includes('Steve · Later reflection'), url);
			if (highlight.screenshots) assert.ok(page.includes('src="data:image/'), url);
		}
	}
}

/** Validate destinations in the new indexes, Markdown and earlier Vault shelves. */
function checkLinks() {
	for (const [source, html] of rendered) {
		for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
			if (href.startsWith('#')) assert.ok(routes.has(href.split('?')[0]), source + ' → ' + href);
			assert.ok(!/^\/(articles|mantras|work-stream)/.test(href), href);
		}
	}
	for (const section of [...collections, ...pages]) {
		for (const item of section.items) {
			for (const href of [item.href, item.action?.[1], item.source?.[1], item.reflection?.href, item.excerpt?.href]) {
				if (href?.startsWith('#')) assert.ok(routes.has(href.split('?')[0]), href);
			}
		}
	}
}

/** Match every website permalink to its original bookmark and downloadable file address. */
function checkPermalinks() {
	const website = new URL('https://steve-obrien.com/articles');
	const file = new URL('file:///Downloads/Steve-OBrien-Vault.html');
	const download = new URL('/Steve-OBrien-Vault.html', website);
	for (const reference of routes) {
		const [section, ...slug] = reference.slice(1).split('/');
		const path = reference === '#vault' ? '/' : '/' + reference.slice(1);
		assert.equal(vaultHref(reference, website), path);
		assert.equal(vaultHref(reference, file), reference);
		assert.equal(vaultHref(reference, download), reference);
		for (const url of [new URL(path, website), new URL('/' + reference, website), new URL(reference, file), new URL(reference, download)]) {
			const route = readRoute(url);
			assert.equal(route.section.id, section, url.href);
			assert.equal(route.item?.id, slug.join('/') || undefined, url.href);
		}
	}
	assert.equal(vaultHref('https://db3.ai/', website), 'https://db3.ai/');
	assert.equal(readRoute(new URL('/projects/', website)).section.id, 'projects');
	assert.equal(readRoute(new URL('/articles/?from=home', website)).section.id, 'articles');
	assert.equal(readRoute(new URL('/mantras/' + mantras[0].slug + '#' + mantras[0].slug, website)).item.id, mantras[0].slug);
	assert.equal(readRoute(new URL('/#brains/why-brains', website)).section.id, 'brains');
	assert.equal(readerLink('https://steve-obrien.com/projects/'), '#projects');
	const filter = 'kind=weekly&project=db3.ai+Cloud';
	for (const url of [new URL('/work-stream?' + filter, website), new URL('#work-stream?' + filter, file)]) {
		const route = readRoute(url);
		assert.equal(route.filters.get('kind'), 'weekly');
		assert.equal(route.filters.get('project'), 'db3.ai Cloud');
	}
}

/** Ensure a combined selection is preserved on each note in the filtered list. */
function checkFilters() {
	const query = 'kind=weekly&project=db3.ai+Cloud';
	const work = library.find(isWork);
	const html = render(work, undefined, query);
	for (const note of workEntries) {
		const matches = note.kind === 'weekly' && note.projects.includes('db3.ai Cloud');
		assert.equal(html.includes('#work-stream/' + note.slug + '?' + query.replace('&', '&amp;')), matches);
	}
}

/** Return true for the work stream section. */
function isWork(section) {
	return section.id === 'work-stream';
}

test('Published article set, lessons, examples and draft exclusion', checkArticles);
test('The home page opens on db3, then the other projects, both books and the Vault gallery', checkHome);
test('Projects lists the three active ventures and both books before past work', checkProjects);
test('The db3 diagram connects the team to the app, Cloud and Framework before Steve’s reflection', checkDb3Story);
test('The db3 cover keeps dark lettering and a red 3 in both colour schemes', checkDb3Contrast);
test('The standalone favicon uses Steve’s avatar', checkFavicon);
test('Writing shows both book covers and destinations', checkWriting);
test('In Extremis includes the three official releases and all 24 track links', checkReleases);
test('New Icon has one history page linked from About and Other Projects', checkCompany);
test('Collection excerpts match linked source passages', checkExcerpts);
test('Standalone HTML excludes the AI drafts and local editor', checkExclusions);
test('Inline formatting preserves the reader output of every published Markdown passage', checkMarkdown);
test('Whole-article editing leaves unrelated Markdown, code and embeds untouched', checkWholeArticles);
test('Lists start at the caret and wrap selected text across paragraphs', checkLists);
test('Every mantra, including points and attributions', checkMantras);
test('Daily and weekly notes, diagrams, images and reflections', checkNotes);
test('Internal links remain in the standalone Vault', checkLinks);
test('Website paths, old Vault bookmarks and downloaded links open the same entries', checkPermalinks);
test('Format and project filters work together', checkFilters);
