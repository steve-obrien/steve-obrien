import { Editor, Extension, Node } from '@tiptap/core';
import { Code } from '@tiptap/extension-code';
import { Text } from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';
import { Image } from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import { Markdown } from '@tiptap/markdown';
import { StarterKit } from '@tiptap/starter-kit';
import { Slice } from '@tiptap/pm/model';
import { Marked } from 'marked';
import { articleEmbed, articleMarkdown, loadArticle } from './articleDocument.js';
import { insertBlock } from './blockCommands.js';

// A heading, caption or JS string must never acquire markup or nested paragraphs.
const plainDocument = Node.create({ name: 'doc', topNode: true, content: 'text*' });

// Course lessons link to filenames written as inline code. Tiptap's default
// code mark would exclude the link and make those documents invalid.
const linkedCode = Code.extend({ excludes: 'bold italic code strike' });

/**
 * Markdown emphasis moves edge spaces outside a mark. Code spans must keep
 * those spaces, e.g. the intentional final space in the next-token lesson.
 * @param {object} node Temporary serialization node with literal code text.
 * @returns {string} A CommonMark span delimited by enough backticks.
 */
function renderCodeSpan(node) {
	const text = node.text;
	let fence = '`';
	while (text.includes(fence)) fence += '`';
	const pad = /^`|`$/.test(text) || (/^ .* $/.test(text) && text.trim()) ? ' ' : '';
	return fence + pad + text + pad + fence;
}
const literalCode = Extension.create({ name: 'literalCode', renderMarkdown: renderCodeSpan });

/**
 * Protect literal spans in a detached JSON copy, leaving editor history and
 * normal linked code marks untouched.
 * @param {object} node Markdown serialization tree.
 */
function preserveCode(node) {
	if (node.type === 'text' && node.marks?.length === 1 && node.marks[0].type === 'code' && /^ | $|`/.test(node.text)) {
		node.type = 'literalCode';
		delete node.marks;
	}
	for (const child of node.content || []) preserveCode(child);
}

/** Treat embedded HTML as literal text, matching the Vault's Markdown reader. */
function skipHtml() {
	return undefined;
}

/**
 * Use the same Tiptap engine and Markdown interchange as DOM Studio. Restrict
 * the available marks to those represented in the Vault's Markdown sources.
 * @returns {object[]} A fresh extension set with isolated Markdown tokenizers.
 */
export function passageExtensions() {
	return [
		StarterKit.configure({
			underline: false, trailingNode: false, code: false,
			link: { openOnClick: false, autolink: false, markdownLinks: true, defaultProtocol: 'https' },
		}),
		linkedCode, literalCode, articleEmbed, TableKit,
		Image.configure({ inline: true }),
		Markdown.configure({ marked: new Marked({ tokenizer: { html: skipHtml, tag: skipHtml } }) }),
	];
}

/**
 * Serialize a new or edited block without extra newlines from table formatting.
 * @param {Editor} editor Markdown serializer owner.
 * @param {object} block Detached JSON of the top-level node to serialize.
 * @returns {string} Markdown for one block.
 */
function serializeBlock(editor, block) {
	preserveCode(block);
	return editor.markdown.serialize({ type: 'doc', content: [block] }).replace(/^\n+|\n+$/g, '');
}

/**
 * Preserve the exact source when undo returns to the initial document.
 * @param {Editor} editor Active editor.
 * @param {object} baseline ProseMirror document at mount time.
 * @param {string} initial Original manuscript block.
 * @param {boolean} formatted Whether the block uses Markdown marks.
 * @returns {string} Text to save or carry into another view.
 */
export function passageValue(editor, baseline, initial, formatted) {
	if (baseline.eq(editor.state.doc)) return initial;
	if (!formatted) return editor.state.doc.textContent;
	if (editor.isEmpty) return '';
	return articleMarkdown(editor, serializeBlock);
}

/**
 * Mount on the actual reading element, preserving its type, width and CSS.
 * Input, selection, composition and undo all stay in one document per edit.
 * @param {HTMLElement} target Current paragraph, heading, quotation or rich block.
 * @param {string} initial Raw source as last seen by the author.
 * @param {string} mode Visual or Markdown source view.
 * @param {boolean} rich Whether the underlying source supports Markdown.
 * @param {string} label Accessible name for the editable area.
 * @param {Function} change Receive changes with the original document for undo.
 * @returns {Editor} Editor owned by the mounted passage.
 */
export function createPassageEditor(target, initial, mode, rich, label, change) {
	const formatted = rich && mode === 'visual';
	const raw = mode === 'source';
	const plain = { type: 'doc', content: initial ? [{ type: 'text', text: initial }] : [] };
	const editor = new Editor({
		element: null,
		injectCSS: false,
		extensions: formatted ? passageExtensions() : [plainDocument, Text, UndoRedo],
		content: formatted ? { type: 'doc', content: [{ type: 'paragraph' }] } : plain,
		editorProps: {
			attributes: {
				class: 'passage-surface ' + (raw ? 'source' : formatted ? 'formatted' : 'plain'),
				'aria-label': label, 'aria-multiline': String(rich), spellcheck: String(!raw),
			},
			scrollThreshold: { top: 105, bottom: 18, left: 0, right: 0 },
			scrollMargin: { top: 128, bottom: 48, left: 0, right: 0 },
			/** Keep list shortcuts consistent with the toolbar and plain fields on one line. */
			handleKeyDown(view, event) {
				if (event.isComposing || view.composing) return false;
				const modified = event.metaKey || event.ctrlKey;
				if (formatted && modified && event.shiftKey && !event.altKey) {
					if (event.code === 'Digit8') return insertBlock(editor, 'bulletList', 'toggleBulletList');
					if (event.code === 'Digit7') return insertBlock(editor, 'orderedList', 'toggleOrderedList');
					if (event.code === 'KeyB') return insertBlock(editor, 'blockquote', 'toggleBlockquote');
				}
				if (event.key !== 'Enter') return false;
				if (modified) return true;
				if (formatted) return false;
				if (raw) view.dispatch(view.state.tr.insertText('\n').scrollIntoView());
				return true;
			},
			/** Paste Markdown as formatted text and preserve line breaks in source mode. */
			handlePaste(view, event) {
				const text = event.clipboardData?.getData('text/plain');
				if (!text) return false;
				if (!formatted) {
					view.dispatch(view.state.tr.insertText(raw ? text : text.replace(/\s*[\r\n]+\s*/g, ' ')).scrollIntoView());
					return true;
				}
				if (event.clipboardData.getData('text/html')) return false;
				const doc = editor.schema.nodeFromJSON(editor.markdown.parse(text));
				view.dispatch(view.state.tr.replaceSelection(Slice.maxOpen(doc.content)).scrollIntoView());
				return true;
			},
		},
	});
	const baseline = formatted ? loadArticle(editor, initial) : editor.state.doc;
	editor.mount({ mount: target });
	/** Publish text on document edits only, leaving cursor movements local. */
	function update() {
		change(editor, baseline);
	}
	editor.on('update', update);
	return editor;
}
