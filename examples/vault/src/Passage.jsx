import { createContext, lazy, Suspense, useContext, useRef, useState } from 'react';
import { PencilSimple } from '@phosphor-icons/react/dist/csr/PencilSimple';
import { Plus } from '@phosphor-icons/react/dist/csr/Plus';
import sections from '../writing/sections.json';
import { markdown } from './markdown.js';

const canEdit = import.meta.env.DEV && !import.meta.env.SSR
	&& ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
export const returnKey = 'vault.savedPassage';
if (canEdit) import('./editing.css');

/**
 * Return to the same passage after rebuilding the page from disk. Store
 * only the position and source identifier, never the user's prose.
 * @param {HTMLElement} main Rendered Vault page.
 * @returns {boolean} Whether a saved reading position was restored.
 */
export function restorePassage(main) {
	if (!canEdit) return false;
	let position;
	try {
		position = JSON.parse(sessionStorage.getItem(returnKey));
		sessionStorage.removeItem(returnKey);
	} catch {
		return false;
	}
	if (!position) return false;
	const { path, id, top } = position;
	if (path !== location.href) return false;
	const target = main.querySelector('[data-passage="' + CSS.escape(id) + '"]');
	if (!target) return false;
	target.querySelector('.edit-passage')?.focus({ preventScroll: true });
	window.scrollBy(0, target.getBoundingClientRect().top - top);
	const notice = document.createElement('div');
	notice.className = 'edit-confirmation';
	notice.setAttribute('role', 'status');
	document.body.append(notice);
	notice.textContent = 'Saved locally';
	/** Remove this non-interactive status after the announcement. */
	function dismissNotice() {
		notice.remove();
	}
	window.setTimeout(dismissNotice, 2600);
	return true;
}

const Editing = createContext(null);
const InlineEditor = canEdit ? lazy(loadEditor) : null;

/** Load the document engine only when a local author starts editing. */
function loadEditor() {
	return import('./InlineEditor.jsx');
}

/**
 * Identify exactly which element may be replaced by an editor. A card's
 * heading, image and credit stay in place while the excerpt is edited.
 * @param {object} props Original HTML tag, text or already rendered Markdown.
 * @returns {JSX.Element} The reader's element or its editable equivalent.
 */
export function PassageText({ as: Tag = 'p', renderPreview, renderer, ...props }) {
	const editing = useContext(Editing);
	const original = <Tag {...props} />;
	if (!editing) return original;
	return (
		<Suspense fallback={original}>
			<InlineEditor {...editing} tag={Tag} className={props.className} renderPreview={renderPreview} renderer={renderer} />
		</Suspense>
	);
}

/**
 * Preserve the reader's original DOM outside the loopback development preview.
 * @param {object} props Source location, raw value, accessible label and reading content.
 * @returns {JSX.Element} A passage with a pencil where editing is available.
 */
export function Passage({ source, text, label = 'Edit passage', children }) {
	if (!canEdit || !source) return children;
	return <LocalPassage source={source} text={text} label={label}>{children}</LocalPassage>;
}

/**
 * Activate one passage in its original layout. Remounting the reader on
 * Cancel also restores the original markup and focus without writing to disk.
 * @param {object} props Source locator, raw text and normal reader content.
 * @returns {JSX.Element} Local edit control and the current passage.
 */
function LocalPassage({ source, text, label, children }) {
	const [active, setActive] = useState(false);
	const wrapper = useRef(null);
	const id = [source.type, source.slug, source.field].join('/');
	const article = source.type === 'article' && source.field === 'body';
	const add = !text && source.type === 'section';
	const Icon = add ? Plus : PencilSimple;

	/** Keep the surrounding links and credits outside the editable area. */
	function begin() {
		setActive(true);
	}

	/** Discard changes and return keyboard focus to the original pencil. */
	function dismiss() {
		setActive(false);
		/** Wait for React to reinstate the pencil before restoring focus. */
		function returnFocus() {
			wrapper.current?.querySelector('.edit-passage')?.focus({ preventScroll: true });
		}
		requestAnimationFrame(returnFocus);
	}

	const editing = active ? { id, source, original: text, label, dismiss, wrapper } : null;
	const button = !active && (
		<button type="button" className="edit-passage" onClick={begin} aria-label={label}>
			<Icon size={16} aria-hidden="true" /><span>{article || add ? label : 'Edit'}</span>
		</button>
	);
	return (
		<div ref={wrapper} className={'passage' + (article ? ' whole-article' : '') + (active ? ' editing' : add ? ' blank' : '')} data-passage={id}>
			{article && button}
			<Editing.Provider value={editing}>{children}</Editing.Provider>
			{!article && button}
		</div>
	);
}

/**
 * Keep optional, personally written introductions separate from archived
 * drafts. Empty sections have no visible placeholder in the standalone file.
 * @param {{slug: string, subject?: string, renderer?: typeof markdown}} props Note key, edit label and common reader/preview renderer.
 * @returns {JSX.Element | null} Markdown note or local prompt to add one.
 */
export function SectionNote({ slug, subject, renderer = markdown }) {
	const text = sections[slug];
	if (text === undefined || (!text && !canEdit)) return null;
	const label = subject ? (text ? 'Edit ' : 'Add ') + subject : text ? 'Edit section text' : 'Add text';
	return (
		<Passage source={{ type: 'section', slug, field: 'intro' }} text={text} label={label}>
			<PassageText as="div" className="section-copy" renderer={renderer} dangerouslySetInnerHTML={{ __html: renderer.render(text) }} />
		</Passage>
	);
}
