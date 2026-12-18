import { randomUUID } from 'node:crypto';
import { readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from '@babel/parser';
import { articleFrontmatterValue } from '../../../scripts/lib/article-files.mjs';

const endpoint = '/__vault/passage';
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const editable = {
	mantra: /^(?:title|(?:body|points)\.\d+)$/,
	work: /^(?:title|summary|(?:paragraphs|closingParagraphs)\.\d+|highlights\.\d+\.(?:title|detail|comment\.quote))$/,
};

/**
 * Stop an invalid or stale edit without leaking local file paths to the browser.
 * @param {number} status HTTP response status.
 * @param {string} message Actionable author-facing explanation.
 */
function reject(status, message) {
	throw Object.assign(new Error(message), { status });
}

/**
 * A stale tab must never replace newer writing in another tab or text editor.
 * @param {boolean} matches Whether the displayed source still matches disk.
 */
function checkCurrent(matches) {
	if (!matches) reject(409, 'This passage changed on disk. Copy your draft before refreshing the page.');
}

/**
 * Find an existing static property or array element without executing the file.
 * @param {object} node Babel literal expression.
 * @param {string} key Exact index or field name.
 * @returns {object | undefined} Matching node, including original offsets.
 */
function field(node, key) {
	if (node?.type === 'ArrayExpression') return node.elements[Number(key)];
	if (node?.type !== 'ObjectExpression') return;
	for (const prop of node.properties) {
		if (prop.type === 'ObjectProperty' && !prop.computed && (prop.key.name ?? prop.key.value) === key) return prop.value;
	}
}

/**
 * Locate a published mantra or note by its stable slug in the exported array.
 * @param {string} raw Unmodified JavaScript module.
 * @param {string} type Collection identifier.
 * @param {string} slug Published record identifier.
 * @returns {object} Record expression with the original source positions.
 */
function locateRecord(raw, type, slug) {
	const name = type === 'mantra' ? 'mantraGroups' : 'workEntries';
	for (const statement of parse(raw, { sourceType: 'module' }).program.body) {
		if (statement.type !== 'ExportNamedDeclaration') continue;
		for (const binding of statement.declaration?.declarations || []) {
			if (binding.id.name !== name) continue;
			for (const entry of binding.init.elements) {
				const rows = type === 'mantra' ? field(entry, 'mantras').elements : [entry];
				for (const row of rows) {
					if (field(row, 'slug')?.value === slug) return row;
				}
			}
		}
	}
	reject(404, 'This entry is no longer available.');
}

/**
 * Replace one string literal, preserving comments, indentation, neighbours,
 * attribution fields and the source's choice of quotation marks.
 * @param {string} raw JavaScript collection source.
 * @param {object} edit Validated passage and replacement text.
 * @returns {string} Patched source.
 */
function patchRecord(raw, edit) {
	if (!editable[edit.type].test(edit.field)) reject(400, 'Choose an editable passage.');
	let node = locateRecord(raw, edit.type, edit.slug);
	for (const part of edit.field.split('.')) node = field(node, part);
	checkCurrent(node?.type === 'StringLiteral' && node.value === edit.original);
	let literal = JSON.stringify(edit.value);
	if (raw[node.start] === "'") literal = "'" + literal.slice(1, -1).replaceAll("'", "\\'") + "'";
	return raw.slice(0, node.start) + literal + raw.slice(node.end);
}

/**
 * Treat the entire body as one edit. Keep frontmatter, outer blank lines and
 * original line endings intact, and reject conflicts anywhere in the body.
 * @param {string} raw Article file including publication metadata.
 * @param {object} edit Article metadata field or complete Markdown document.
 * @returns {string} Article with only the selected text replaced.
 */
function patchArticle(raw, edit) {
	const header = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	if (!header || articleFrontmatterValue(raw, 'status') !== 'published') reject(404, 'Article unavailable.');
	const declaredSlug = articleFrontmatterValue(raw, 'slug');
	checkCurrent(!declaredSlug || declaredSlug === edit.slug);
	if (edit.field === 'title' || edit.field === 'description') {
		if (/[\r\n]/.test(edit.value)) reject(400, 'Keep the title or description on one line.');
		const line = header[0].match(new RegExp('^' + edit.field + ':[ \\t]*(.*)$', 'm'));
		checkCurrent(line && articleFrontmatterValue(raw, edit.field) === edit.original);
		const start = line.index + line[0].length - line[1].length;
		// The site's frontmatter reader strips outer quotes and recognises
		// numbers, booleans and bracketed lists. Keep these fields as prose.
		const text = edit.value.trim();
		const quoted = line[1].trim().match(/^(['"]).*\1$/);
		const quote = quoted?.[1] || (/^['"]|['"]$|^(?:true|false|\d+(?:\.\d+)?|\[.*\])$/.test(text) ? '"' : '');
		return raw.slice(0, start) + quote + text + quote + raw.slice(start + line[1].length);
	}
	if (edit.field !== 'body') reject(400, 'Choose an editable article field.');
	const body = raw.slice(header[0].length).trim();
	checkCurrent(body.replaceAll('\r\n', '\n') === edit.original);
	const offset = raw.indexOf(body, header[0].length);
	const value = edit.value.replace(/\r?\n/g, raw.includes('\r\n') ? '\r\n' : '\n');
	return raw.slice(0, offset) + value + raw.slice(offset + body.length);
}

/**
 * Edit only existing section keys. Empty text removes a local introduction.
 * @param {string} raw Vault-only personal introductions.
 * @param {object} edit Section route and text shown when editing began.
 * @returns {string} Updated introductions file.
 */
function patchSection(raw, edit) {
	const sections = JSON.parse(raw);
	if (edit.field !== 'intro' || !Object.hasOwn(sections, edit.slug)) reject(404, 'Unknown section.');
	checkCurrent(sections[edit.slug] === edit.original);
	sections[edit.slug] = edit.value;
	return JSON.stringify(sections, null, '\t') + '\n';
}

/**
 * Apply one local write. The browser supplies a content identifier, never a
 * file path. Reject links out of the source tree and replace files atomically.
 * @param {string} root Absolute Vault package directory.
 * @param {object} edit Source locator, displayed text and replacement.
 * @returns {Promise<{file:string, content:string}>} Exact write for Vite's update hook.
 */
export async function savePassage(root, edit) {
	if (!edit || typeof edit.original !== 'string' || typeof edit.value !== 'string' || typeof edit.field !== 'string'
		|| typeof edit.slug !== 'string' || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(edit.slug)) reject(400, 'Invalid passage.');
	if (edit.type !== 'section' && !edit.value.trim()) reject(400, 'Please enter some text.');
	const pages = join(root, '../../src/pages');
	let file;
	let patch;
	switch (edit.type) {
		case 'article':
			file = join(pages, 'articles/content', edit.slug + '.md');
			patch = patchArticle;
			break;
		case 'mantra':
			file = join(pages, 'mantras/mantras.js');
			patch = patchRecord;
			break;
		case 'work':
			file = join(pages, 'work-stream/entries.js');
			patch = patchRecord;
			break;
		case 'section':
			file = join(root, 'writing/sections.json');
			patch = patchSection;
			break;
		default:
			reject(400, 'Unknown source.');
	}
	if (await realpath(file) !== file) reject(400, 'Choose a local manuscript.');
	const raw = await readFile(file, 'utf8');
	const content = patch(raw, edit);
	const temporary = file + '.' + randomUUID() + '.tmp';
	try {
		await writeFile(temporary, content, { flag: 'wx', mode: (await stat(file)).mode });
		checkCurrent(await readFile(file, 'utf8') === raw);
		await rename(temporary, file);
	} finally {
		await unlink(temporary).catch(ignoreMissing);
	}
	return { file, content };
}

/** An atomic rename consumes the temporary file. Propagate other cleanup errors. */
function ignoreMissing(error) {
	if (error.code !== 'ENOENT') throw error;
}

/**
 * Allow small JSON edits only from a local tab on this development server.
 * @param {import('node:http').IncomingMessage} request Browser save request.
 * @returns {Promise<object>} Parsed passage payload.
 */
async function readEdit(request) {
	if (request.method !== 'POST') reject(405, 'Use POST to save.');
	const host = request.headers.host;
	if (!loopback.has(request.socket.remoteAddress) || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
		|| request.headers.origin !== 'http://' + host) reject(403, 'Save from the local Vault preview.');
	if (request.headers['content-type']?.split(';')[0] !== 'application/json') reject(415, 'Send JSON.');
	const chunks = [];
	let size = 0;
	for await (const chunk of request) {
		size += chunk.length;
		if (size > 256 * 1024) reject(413, 'This passage is too long. Try a smaller edit.');
		chunks.push(chunk);
	}
	try {
		return JSON.parse(Buffer.concat(chunks).toString('utf8'));
	} catch {
		reject(400, 'Invalid edit.');
	}
}

/**
 * Install the editor only in Vite development. Serialising saves keeps two
 * open passages from overwriting each other in the same shared source file.
 * @returns {import('vite').Plugin} Local authoring middleware.
 */
export function passageEditor() {
	let pending = Promise.resolve();
	const saved = new Map();
	return {
		name: 'vault-passage-editor',
		apply: 'serve',
		/** Register the write endpoint on the development server only. */
		configureServer(server) {
			/** Leave unrelated requests to Vite and report only public editor errors. */
			async function handleEdit(request, response, next) {
				if (request.url !== endpoint) return next();
				response.setHeader('Content-Type', 'application/json');
				response.setHeader('Cache-Control', 'no-store');
				try {
					const edit = await readEdit(request);
					/** Queue only the file operation, never the incoming request body. */
					async function write() {
						const { file, content } = await savePassage(server.config.root, edit);
						saved.set(file, content);
						server.moduleGraph.onFileChange(file);
					}
					const result = pending.then(write, write);
					pending = result;
					await result;
					response.end(JSON.stringify({ saved: true }));
				} catch (error) {
					response.statusCode = error.status || (error.code === 'ENOENT' ? 404 : 500);
					response.end(JSON.stringify({ error: error.status ? error.message : 'Could not save this passage. Your draft is still here.' }));
				}
			}
			server.middlewares.use(handleEdit);
		},
		/** Let the saving tab restore its reading position after the write completes. */
		async handleHotUpdate({ file, read }) {
			if (!saved.has(file)) return;
			const content = saved.get(file);
			saved.delete(file);
			if (await read() === content) return [];
		},
	};
}
