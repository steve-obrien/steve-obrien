import { Fragment } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';

/**
 * Drop separator spaces only at a newly made paragraph boundary. Working
 * with fragments keeps links, emphasis and inline code on their original text.
 * @param {Fragment} content Selected inline nodes.
 * @returns {Fragment} Content without leftover word separators.
 */
function trimBoundary(content) {
	const start = content.firstChild?.text?.match(/^[ \t]+/)?.[0].length || 0;
	const end = content.lastChild?.text?.match(/[ \t]+$/)?.[0].length || 0;
	return content.cut(start, Math.max(start, content.size - end));
}

/**
 * Make one list item per selected line, including lines within a paragraph
 * separated by Shift+Enter or by soft line breaks from the Markdown source.
 * @param {Fragment} content Inlines within a single selected paragraph.
 * @returns {Fragment[]} Lines retaining their individual marks.
 */
function selectedLines(content) {
	const lines = [];
	let nodes = [];
	/** Close the current item and begin collecting the next one. */
	function finish() {
		lines.push(trimBoundary(Fragment.fromArray(nodes)));
		nodes = [];
	}
	/** Split only real line breaks, retaining atoms and marked text. */
	function append(node) {
		if (node.type.name === 'hardBreak') return finish();
		if (!node.isText) {
			nodes.push(node);
			return;
		}
		for (const [i, part] of node.text.split('\n').entries()) {
			if (i) finish();
			if (part) nodes.push(node.withText(part));
		}
	}
	content.forEach(append);
	finish();
	return lines;
}

/**
 * Insert a list or quotation exactly at the caret. A partial selection becomes
 * a block of its own, leaving both unselected sides as ordinary paragraphs.
 * Nested blocks use Tiptap's normal list conversion and lift behaviour.
 * @param {import('@tiptap/core').Editor} editor Active document.
 * @param {'bulletList'|'orderedList'|'blockquote'} kind Requested block.
 * @param {string} toggle Tiptap command for nested or existing blocks.
 * @returns {boolean} Whether the edit was applied.
 */
export function insertBlock(editor, kind, toggle) {
	const { selection, doc, schema } = editor.state;
	const { $from, $to } = selection;
	const first = $from.index(0);
	const last = $to.index(0);
	if ($from.depth !== 1 || $to.depth !== 1) return editor.commands[toggle]();
	const quote = kind === 'blockquote';
	const items = [];
	for (let i = first; i <= last; i++) {
		const node = doc.child(i);
		if (!['paragraph', 'heading'].includes(node.type.name)) return editor.commands[toggle]();
		const selected = node.content.cut(i === first ? $from.parentOffset : 0, i === last ? $to.parentOffset : node.content.size);
		for (const line of quote ? [trimBoundary(selected)] : selectedLines(selected)) {
			const paragraph = schema.nodes.paragraph.create(null, line);
			items.push(quote ? paragraph : schema.nodes.listItem.create(null, paragraph));
		}
	}
	const before = trimBoundary($from.parent.content.cut(0, $from.parentOffset));
	const after = trimBoundary($to.parent.content.cut($to.parentOffset));
	const block = schema.nodes[kind].create(null, items);
	const replacement = [];
	if (before.size) replacement.push($from.parent.copy(before));
	const start = $from.before(1) + (replacement[0]?.nodeSize || 0);
	replacement.push(block);
	if (after.size) replacement.push($to.parent.copy(after));

	/** Replace the selected blocks in one transaction so one Undo restores them. */
	function replace({ tr }) {
		tr.replaceWith($from.before(1), $to.after(1), replacement);
		// A list wraps text in list > item > paragraph, a quote in quote > paragraph.
		const inset = quote ? 2 : 3;
		tr.setSelection(TextSelection.create(tr.doc, start + inset, start + block.nodeSize - inset));
		tr.scrollIntoView();
		return true;
	}
	return editor.commands.command(replace);
}
