import { Node } from '@tiptap/core';
import { markdown } from './markdown.js';

// ProseMirror keeps the identities of unchanged blocks across transactions.
// Each retained node can therefore recover its own exact source, even when
// identical paragraphs move or new text changes all the line numbers.
const originals = new WeakMap();

/** Display site-specific media as one unit without interpreting its attributes as HTML. */
export const articleEmbed = Node.create({
	name: 'articleEmbed',
	group: 'block',
	atom: true,
	/** Preserve the original directive and its visible caption separately. */
	addAttributes() {
		return { raw: { default: '' }, caption: { default: '' } };
	},
	/** Show a readable placeholder in the editor. Preview uses the real player or image. */
	renderHTML({ node }) {
		return ['div', { class: 'article-embed', contenteditable: 'false' }, node.attrs.caption];
	},
	/** Return the original syntax if an embed moves with an edited selection. */
	renderMarkdown(node) {
		return node.attrs.raw;
	},
});

/**
 * Identify media and archival markers which have no generic Markdown equivalent.
 * @param {string} raw An entire top-level Markdown block.
 * @returns {string | undefined} Caption for an atomic block, if needed.
 */
function mediaCaption(raw) {
	if (raw.startsWith('::ArticleYouTube{')) return 'Video · ' + (raw.match(/title="([^"]+)"/)?.[1] || 'YouTube');
	if (raw.startsWith('::: @figure ')) return 'Figure · ' + (raw.match(/!\[([^\]]+)\]/)?.[1] || 'Image');
	if (/^###### sbb-itb-[\da-f]+$/.test(raw)) return 'Archive marker';
}

/**
 * Load one continuous document. Source boundaries are used only for faithful
 * serialization. Editing, selections, lists and history span the whole body.
 * @param {import('@tiptap/core').Editor} editor Unmounted editor with its schema ready.
 * @param {string} source Complete manuscript, excluding frontmatter.
 * @returns {import('@tiptap/pm/model').Node} Baseline document for undo checks.
 */
export function loadArticle(editor, source) {
	const content = [];
	const records = [];
	const lines = source.split('\n');
	let previousEnd = 0;

	/** Store both the editable representation and the block's exact Markdown. */
	function append(start, end, label) {
		const raw = lines.slice(start, end).join('\n').replace(/\n+$/, '');
		const caption = label || mediaCaption(raw);
		const nodes = caption
			? [{ type: 'articleEmbed', attrs: { raw, caption } }]
			: editor.markdown.parse(raw).content;
		// Keep unsupported syntax verbatim for editing in the Markdown view.
		const block = nodes?.length === 1 ? nodes[0] : { type: 'articleEmbed', attrs: { raw, caption: 'Markdown block' } };
		const gap = lines.slice(previousEnd, start).join('\n');
		records.push({ raw, gap: (content.length ? '\n' : '') + gap + (start > previousEnd ? '\n' : '') });
		content.push(block);
		previousEnd = start + raw.split('\n').length;
	}

	/** Reference definitions never produce reader tokens, but belong in the file. */
	function preserveGap(end) {
		let start = previousEnd;
		while (start < end && !lines[start].trim()) start++;
		if (start < end) append(start, end, 'Markdown references');
	}

	for (const token of markdown.parse(source, {})) {
		if (token.level !== 0 || token.nesting === -1 || !token.map) continue;
		const [start, end] = token.map;
		preserveGap(start);
		append(start, end);
	}
	preserveGap(lines.length);
	if (!content.length) content.push({ type: 'paragraph' });
	editor.commands.setContent({ type: 'doc', content }, { emitUpdate: false, errorOnInvalidContent: true });
	editor.commands.setTextSelection(1);
	const doc = editor.state.doc;
	for (const [index, record] of records.entries()) originals.set(doc.child(index), record);
	return doc;
}

/**
 * Reuse untouched source including table alignment, list indentation, code
 * fences and blank lines. Serialize only new or modified top-level content.
 * @param {import('@tiptap/core').Editor} editor Active editor.
 * @param {Function} serialize Single-block Markdown serializer.
 * @returns {string} Complete updated manuscript.
 */
export function articleMarkdown(editor, serialize) {
	const doc = editor.state.doc;
	let text = '';
	let previous;
	for (let index = 0; index < doc.childCount; index++) {
		const node = doc.child(index);
		const original = originals.get(node);
		if (index > 0) {
			const gap = original?.gap;
			text += gap && (previous || gap.length > 1) ? gap : '\n\n';
		}
		text += original ? original.raw : serialize(editor, node.toJSON());
		previous = original;
	}
	return text.replace(/^\n+|\n+$/g, '');
}
