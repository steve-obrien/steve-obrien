import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { parse } from '@babel/parser';
import { passageEditor, savePassage } from '../scripts/passage-editor.mjs';

/**
 * Build a disposable source tree with the Vault's actual directory layout.
 * @param {import('node:test').TestContext} t Current test, responsible for cleanup.
 * @param {string} relative Fixture path, relative to the website root.
 * @param {string} text Initial file contents.
 * @returns {Promise<object>} Isolated package root and file path.
 */
async function fixture(t, relative, text) {
	const directory = await realpath(await mkdtemp(join(tmpdir(), 'vault-passage-')));
	/** Remove only files belonging to this fixture. */
	async function cleanup() {
		await rm(directory, { recursive: true, force: true });
	}
	t.after(cleanup);
	const root = join(directory, 'examples/vault');
	const file = join(directory, relative);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, text);
	return { root, file };
}

/** Verify a whole-article save respects repeated text, metadata and CRLFs. */
async function article(t) {
	const header = '---\r\ntitle: Test\r\nstatus: published\r\ndescription: Intro\r\n---\r\n\r\n';
	const body = 'Repeated.\r\n\r\nRepeated.\r\n\r\n## Heading\r\n';
	const { root, file } = await fixture(t, 'src/pages/articles/content/course/one.md', header + body);
	const edit = {
		type: 'article', slug: 'course/one', field: 'body', original: body.trim().replaceAll('\r\n', '\n'),
		value: 'Repeated.\n\n- First\n- Second\n\n## Heading\n\nLast line.',
	};
	await savePassage(root, edit);
	const expected = header + 'Repeated.\r\n\r\n- First\r\n- Second\r\n\r\n## Heading\r\n\r\nLast line.\r\n';
	assert.equal(await readFile(file, 'utf8'), expected);
	await assert.rejects(savePassage(root, edit), { status: 409 });
	await assert.rejects(savePassage(root, { ...edit, original: 'Repeated.', from: 0, to: 1 }), { status: 409 });
	await assert.rejects(savePassage(root, { ...edit, field: 'status' }), { status: 400 });
	await assert.rejects(savePassage(root, { ...edit, field: 'title', value: 'New\nstatus: changed' }), { status: 400 });
	await savePassage(root, { ...edit, field: 'description', original: 'Intro', value: 'New intro' });
	assert.equal(await readFile(file, 'utf8'), expected.replace('Intro', 'New intro'));
	await savePassage(root, { ...edit, field: 'title', original: 'Test', value: '1984' });
	assert.ok((await readFile(file, 'utf8')).includes('title: "1984"\r\n'));
}

/** Check that an edit changes only the named literal and remains valid JavaScript. */
async function mantra(t) {
	const raw = "// Preserve this comment\nexport const mantraGroups = [{mantras: [{slug: 'one', body: ['Same', 'Same']}]}];\n";
	const { root, file } = await fixture(t, 'src/pages/mantras/mantras.js', raw);
	const edit = { type: 'mantra', slug: 'one', field: 'body.1', original: 'Same', value: "It's \"here\".\nA \\ line." };
	await savePassage(root, edit);
	const patched = await readFile(file, 'utf8');
	assert.ok(patched.startsWith(raw.slice(0, raw.lastIndexOf("'Same'"))));
	assert.equal(parse(patched, { sourceType: 'module' }).program.body[0].declaration.declarations[0].init.elements[0]
		.properties[0].value.elements[0].properties[1].value.elements[1].value, edit.value);
	await assert.rejects(savePassage(root, { ...edit, field: 'slug' }), { status: 400 });
	await assert.rejects(savePassage(root, edit), { status: 409 });
}

/** Ensure edits cannot mix automated notes and later personal annotations. */
async function work(t) {
	const raw = 'export const workEntries = [{"slug":"week","highlights":[{"detail":"AI note","comment":{"date":"2026-11-11","quote":"Steve"}}]}];';
	const { root, file } = await fixture(t, 'src/pages/work-stream/entries.js', raw);
	const edit = { type: 'work', slug: 'week', field: 'highlights.0.comment.quote', original: 'Steve', value: 'My comment' };
	await savePassage(root, edit);
	await assert.rejects(savePassage(root, { ...edit, field: 'highlights.0.comment.date' }), { status: 400 });
	await savePassage(root, { ...edit, field: 'highlights.0.detail', original: 'AI note', value: 'Edited note' });
	assert.equal(await readFile(file, 'utf8'), raw.replace('Steve', 'My comment').replace('AI note', 'Edited note'));
}

/** Verify optional section text, concurrent saves and invalid targets without a listener. */
async function localOnly(t) {
	const { root, file } = await fixture(t, 'examples/vault/writing/sections.json', '{"music/in-extremis":""}');
	const edit = { type: 'section', slug: 'music/in-extremis', field: 'intro', original: '', value: 'New text.' };
	const plugin = passageEditor();
	assert.equal(plugin.apply, 'serve');
	let middleware;
	plugin.configureServer({
		config: { root },
		/** Capture exactly the development middleware that Vite would run. */
		middlewares: { use(handler) { middleware = handler; } },
		/** No module cache is attached to this temporary filesystem. */
		moduleGraph: { onFileChange() {} },
	});
	/** Send a simulated JSON request from the selected browser origin. */
	async function send(origin) {
		const request = Readable.from([Buffer.from(JSON.stringify(edit))]);
		request.url = '/__vault/passage';
		request.socket = { remoteAddress: '127.0.0.1' };
		request.headers = { host: '127.0.0.1:8204', origin, 'content-type': 'application/json' };
		request.method = 'POST';
		const response = {
			statusCode: 200,
			/** The test examines only the completed status and body. */
			setHeader() {},
			/** Retain the JSON response for assertions. */
			end(text) { this.data = JSON.parse(text); },
		};
		await middleware(request, response);
		return response.statusCode;
	}
	const origin = 'http://127.0.0.1:8204';
	assert.equal(await send('https://example.org'), 403);
	assert.deepEqual(await Promise.all([send(origin), send(origin)]), [200, 409]);
	assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { 'music/in-extremis': edit.value });
	await assert.rejects(savePassage(root, { ...edit, slug: 'unknown' }), { status: 404 });
	await assert.rejects(savePassage(root, { ...edit, slug: '../outside' }), { status: 400 });
	await savePassage(root, { ...edit, original: edit.value, value: '' });
	assert.equal(JSON.parse(await readFile(file, 'utf8'))[edit.slug], '');
}

test('Whole-article saves preserve metadata, line endings and reject stale partial drafts', article);
test('Mantras retain other literals and special characters', mantra);
test('AI notes and personal reflections have separate editable fields', work);
test('Only the local development preview can save existing section notes', localOnly);
