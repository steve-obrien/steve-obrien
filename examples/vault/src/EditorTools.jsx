import { useEffect, useState } from 'react';
import { ArrowUUpLeft } from '@phosphor-icons/react/dist/csr/ArrowUUpLeft';
import { ArrowUUpRight } from '@phosphor-icons/react/dist/csr/ArrowUUpRight';
import { TextB } from '@phosphor-icons/react/dist/csr/TextB';
import { TextItalic } from '@phosphor-icons/react/dist/csr/TextItalic';
import { Code } from '@phosphor-icons/react/dist/csr/Code';
import { MarkdownLogo } from '@phosphor-icons/react/dist/csr/MarkdownLogo';
import { LinkSimple } from '@phosphor-icons/react/dist/csr/LinkSimple';
import { LinkBreak } from '@phosphor-icons/react/dist/csr/LinkBreak';
import { ListBullets } from '@phosphor-icons/react/dist/csr/ListBullets';
import { ListNumbers } from '@phosphor-icons/react/dist/csr/ListNumbers';
import { Quotes } from '@phosphor-icons/react/dist/csr/Quotes';
import { Eye } from '@phosphor-icons/react/dist/csr/Eye';
import { PencilSimple } from '@phosphor-icons/react/dist/csr/PencilSimple';
import { AiByline } from './Credits.jsx';
import { markdown } from './markdown.js';
import { insertBlock } from './blockCommands.js';

const actions = [
	['Bold', TextB, 'bold', 'toggleBold'],
	['Italic', TextItalic, 'italic', 'toggleItalic'],
	['Inline code', Code, 'code', 'toggleCode'],
	['Link', LinkSimple, 'link'],
	['Bullet list', ListBullets, 'bulletList', 'toggleBulletList'],
	['Numbered list', ListNumbers, 'orderedList', 'toggleOrderedList'],
	['Quote', Quotes, 'blockquote', 'toggleBlockquote'],
];

/**
 * Provide visible icons with explicit accessible names and keyboard focus.
 * @param {object} props Label, icon, action, and optional toggle/disabled state.
 * @returns {JSX.Element} One compact toolbar action.
 */
function Tool({ name, icon: Icon, action, pressed, disabled }) {
	return (
		<button type="button" title={name} aria-label={name} aria-pressed={pressed} onClick={action} disabled={disabled}>
			<Icon size={19} weight={pressed ? 'bold' : 'regular'} aria-hidden="true" />
		</button>
	);
}

/**
 * Edit a link inside the toolbar so the text selection stays in the document.
 * @param {object} props Editor whose selection owns the link, and close callback.
 * @returns {JSX.Element} URL field with apply, remove and cancel actions.
 */
function LinkField({ editor, close }) {
	const href = editor.getAttributes('link').href || '';
	const [value, setValue] = useState(href);
	const [error, setError] = useState('');

	/** Accept article-relative links as well as web and email addresses. */
	function apply(event) {
		event.preventDefault();
		let url = value.trim();
		if (/^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(url)) url = 'https://' + url;
		if (!url || /\s/.test(url) || !markdown.validateLink(url) || !/^(?:https?:\/\/|mailto:|tel:|#|\/|\.\.?\/)/i.test(url)) {
			setError('Enter a web address, email link or local path.');
			return;
		}
		const chain = editor.chain().focus().extendMarkRange('link');
		if (editor.state.selection.empty && !href) {
			chain.insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }).run();
		} else {
			chain.setLink({ href: url }).run();
		}
		close();
	}

	/** Remove the link while retaining the visible words. */
	function remove() {
		editor.chain().focus().extendMarkRange('link').unsetLink().run();
		close();
	}

	/** Retain the typed URL independently of the selected text. */
	function change(event) {
		setValue(event.target.value);
		setError('');
	}

	/** Escape closes only the link controls, retaining the passage draft. */
	function onKeyDown(event) {
		if (event.key !== 'Escape') return;
		event.stopPropagation();
		close();
	}

	return (
		<form className="passage-link" onSubmit={apply} onKeyDown={onKeyDown}>
			<input autoFocus type="text" inputMode="url" aria-label="Link address" value={value} placeholder="https://" onChange={change} />
			{href && <Tool name="Remove link" icon={LinkBreak} action={remove} />}
			<button type="button" onClick={close}>Back</button>
			<button className="save" type="submit">Apply</button>
			{error && <div className="passage-problem" role="alert">{error}</div>}
		</form>
	);
}

/**
 * Reuse DOM Studio's selection-aware approach. Commands operate on the
 * current editor selection, without copying HTML from the rendered page.
 * @param {object} props Active Tiptap instance, source capabilities and view controls.
 * @returns {JSX.Element} Formatting and local save controls for a single passage.
 */
export function EditorTools({ editor, rich, mode, setMode, ai, source, saving, save, dismiss, unchanged }) {
	const [link, setLink] = useState(false);
	const [, setRevision] = useState(0);
	const visual = rich && mode === 'visual';
	const active = editor && !editor.isDestroyed;
	const controls = [];

	/** Update pressed marks when moving through text, including keyboard selections. */
	function observe() {
		if (!editor || editor.isDestroyed) return;
		let revision = 0;
		/** Trigger a render with the latest selection and undo availability. */
		function refresh() {
			setRevision(++revision);
		}
		/** Open the link field with the normal document shortcut. */
		function shortcut(event) {
			if (visual && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault();
				setLink(true);
			}
		}
		const node = editor.view.dom;
		editor.on('transaction', refresh);
		node.addEventListener('keydown', shortcut);
		/** Release only the handlers belonging to this editor. */
		return function unsubscribe() {
			editor.off('transaction', refresh);
			node.removeEventListener('keydown', shortcut);
		};
	}
	useEffect(observe, [editor, visual]);

	/** Keep mouse formatting from clearing a text selection. */
	function retainSelection(event) {
		if (event.target.closest('button')) event.preventDefault();
	}

	/** Restore the selection or caret after closing the URL controls. */
	function closeLink() {
		setLink(false);
		editor.commands.focus();
	}

	/** Change the current text block without replacing its contents. */
	function chooseBlock(event) {
		const level = Number(event.target.value);
		const chain = editor.chain().focus();
		if (level) chain.setHeading({ level }).run();
		else chain.setParagraph().run();
	}

	/** Return to visual editing from raw Markdown or the final preview. */
	function visualMode() {
		setMode('visual');
	}

	/** Toggle raw Markdown in the same position as the rendered text. */
	function sourceMode() {
		setMode(mode === 'source' ? 'visual' : 'source');
	}

	/** Render the current draft through the actual reader before saving. */
	function previewMode() {
		setMode('preview');
	}

	/** Undo the latest edit in the current view. */
	function undo() {
		editor.chain().focus().undo().run();
	}

	/** Redo a change that was previously undone. */
	function redo() {
		editor.chain().focus().redo().run();
	}

	if (link && active) return <LinkField editor={editor} close={closeLink} />;
	if (active && visual) {
		for (const [name, icon, mark, command] of actions) {
			/** Apply the selected mark or block to the current selection. */
			function run() {
				if (!command) setLink(true);
				else if (['bulletList', 'orderedList', 'blockquote'].includes(mark)) {
					insertBlock(editor, mark, command);
					editor.commands.focus();
				}
				else editor.chain().focus()[command]().run();
			}
			controls.push(<Tool key={mark} name={name} icon={icon} action={run} pressed={editor.isActive(mark)} />);
		}
	}
	const level = visual && active ? editor.getAttributes('heading').level || 0 : 0;
	return (
		<div className="passage-actions" onMouseDown={retainSelection}>
			{ai && <AiByline compact />}
			{source.type === 'mantra' && <span className="source-hint">Original mantra</span>}
			{active && <div className="tool-group">
				<Tool name="Undo" icon={ArrowUUpLeft} action={undo} disabled={!editor.can().undo() || saving} />
				<Tool name="Redo" icon={ArrowUUpRight} action={redo} disabled={!editor.can().redo() || saving} />
			</div>}
			{active && visual && <div className="tool-group formatting">
				<select aria-label="Text style" title="Text style" value={level} onChange={chooseBlock} disabled={saving}>
					<option value="0">Text</option>
					<option value="2">H2</option>
					<option value="3">H3</option>
					<option value="4">H4</option>
					{[1, 5, 6].includes(level) && <option value={level}>H{level}</option>}
				</select>
				{controls}
			</div>}
			{rich && <div className="tool-group">
				{mode !== 'visual' && <Tool name="Visual editing" icon={PencilSimple} action={visualMode} />}
				<Tool name="Markdown source" icon={MarkdownLogo} pressed={mode === 'source'} action={sourceMode} />
				{mode !== 'preview' && <Tool name="Preview" icon={Eye} action={previewMode} />}
			</div>}
			<div className="tool-group finish">
				<button type="button" disabled={saving} onClick={dismiss} title="Cancel (Esc)">Cancel</button>
				<button type="button" className="save" disabled={saving || unchanged} onClick={save} title="Save locally (⌘ / Ctrl + Enter)">{saving ? 'Saving…' : 'Save'}</button>
			</div>
		</div>
	);
}
