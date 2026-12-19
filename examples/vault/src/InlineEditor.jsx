import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createPassageEditor, passageValue } from './passageDocument.js';
import { EditorTools } from './EditorTools.jsx';
import { markdown } from './markdown.js';
import { returnKey } from './Passage.jsx';

/**
 * Reserve room between the previous line and the toolbar so the author's
 * name and neighbouring text stay legible. Follow mobile keyboard resizing.
 * @param {HTMLElement} target Editable text or read-only preview.
 * @param {HTMLElement} bar Floating editor controls.
 * @param {HTMLElement} space Space above the text for the floating toolbar.
 * @returns {Function} Release resize and scroll listeners on dismissal.
 */
function anchorTools(target, bar, space) {
	const viewport = window.visualViewport;
	/** Pin the controls above the text while scrolling through a long passage. */
	function position() {
		const rect = target.getBoundingClientRect();
		const { offsetTop = 0, offsetLeft = 0, width = innerWidth, height = innerHeight } = viewport || {};
		const heightNeeded = bar.offsetHeight + 14;
		const top = Math.max(offsetTop + 8, Math.min(rect.top - heightNeeded, offsetTop + height - heightNeeded));
		const left = Math.max(offsetLeft + 8, Math.min(rect.left, offsetLeft + width - bar.offsetWidth - 8));
		bar.style.transform = 'translate(' + Math.round(left) + 'px, ' + Math.round(top) + 'px)';
	}
	/** Reserve only the space which is missing after normal paragraph margins. */
	function fit() {
		const gap = target.getBoundingClientRect().top - space.getBoundingClientRect().bottom;
		space.style.height = Math.max(1, bar.offsetHeight + 20 - gap) + 'px';
		position();
	}
	const observer = new ResizeObserver(fit);
	observer.observe(target);
	observer.observe(bar);
	window.addEventListener('scroll', position, true);
	window.addEventListener('resize', position);
	viewport?.addEventListener('resize', position);
	viewport?.addEventListener('scroll', position);
	fit();
	const { top: y, bottom } = target.getBoundingClientRect();
	if ((y < bar.offsetHeight + 28 && (y >= 0 || bottom < 100)) || y > innerHeight - 110) {
		window.scrollBy(0, y - Math.max(bar.offsetHeight + 28, innerHeight * .33));
		position();
	}
	/** Remove every observer when this editor closes or changes view. */
	return function release() {
		observer.disconnect();
		window.removeEventListener('scroll', position, true);
		window.removeEventListener('resize', position);
		viewport?.removeEventListener('resize', position);
		viewport?.removeEventListener('scroll', position);
	};
}

/**
 * Edit directly inside the reader's heading, paragraph, excerpt or Markdown
 * block. The toolbar lives outside the article and its links via a portal.
 * @param {object} props Mounted element, immutable source location and saved value.
 * @returns {JSX.Element} In-place editor and controls for the active format.
 */
export default function InlineEditor({ id, tag: Tag, className, source, original, label, dismiss, wrapper, renderPreview, renderer = markdown }) {
	const target = useRef(null);
	const rendered = useRef(null);
	const space = useRef(null);
	const bar = useRef(null);
	const [editor, setEditor] = useState(null);
	const [draft, setDraft] = useState(original);
	const [mode, setMode] = useState('visual');
	const [preview, setPreview] = useState(false);
	const [saving, setSaving] = useState(false);
	const [problem, setProblem] = useState('');
	const personal = source.type === 'section';
	const rich = personal || (source.type === 'article' && source.field === 'body');
	const ai = source.type === 'work' && !source.field.endsWith('.comment.quote');
	const value = personal ? draft.trim() : draft;
	const dirty = value !== original;

	/** Preview leaves the editor and its selection and undo stack intact. */
	function changeMode(next) {
		if (saving) return;
		setPreview(next === 'preview');
		if (next !== 'preview' && next !== mode) {
			setEditor(null);
			setMode(next);
		}
		setProblem('');
	}

	/** Replace only the view when switching between formatted text and source. */
	function mount() {
		const initial = draft;
		/** Track the smallest possible scope of changes, even after undo. */
		function change(instance, baseline) {
			setDraft(passageValue(instance, baseline, initial, rich && mode === 'visual'));
			setProblem('');
		}
		const instance = createPassageEditor(target.current, initial, mode, rich, label, change);
		setEditor(instance);
		/** Release ProseMirror and its selection handlers on mode change. */
		return function destroy() {
			instance.destroy();
		};
	}

	/** Set up positioning after the toolbar and the target are in the DOM. */
	function follow() {
		if (!editor) return;
		if (!preview) editor.view.focus();
		return anchorTools(rendered.current || target.current, bar.current, space.current);
	}

	/** Use the same local write and conflict checks for every editor mode. */
	async function save() {
		if (saving || !dirty || (!personal && !value.trim())) return;
		setSaving(true);
		setProblem('');
		editor?.setEditable(false, false);
		try {
			const response = await fetch('/__vault/passage', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ...source, original, value }),
			});
			const result = await response.json();
			if (!response.ok || !result.saved) throw new Error(result.error || 'Could not save this passage.');
		} catch (error) {
			editor?.setEditable(true, false);
			setProblem(error.message + ' Your draft is still here.');
			setSaving(false);
			return;
		}
		if (!wrapper.current) return;
		const top = wrapper.current.getBoundingClientRect().top;
		try {
			sessionStorage.setItem(returnKey, JSON.stringify({ path: location.href, id, top }));
		} catch {
			// File persistence does not require browser storage.
		}
		location.reload();
	}

	// Keep the latest manuscript in the shortcut handler without re-installing
	// all the navigation guards on every keystroke.
	const saveFromKeyboard = useEffectEvent(save);

	/** Guard the draft across browser navigation and linked card interactions. */
	function protectDraft() {
		const path = location.href;
		const state = history.state;
		let restoring = false;
		/** Make the whole linked card inert while its description is editable. */
		function guardLinks(event) {
			const anchor = event.target.closest('a');
			if (!anchor || event.defaultPrevented) return;
			if (wrapper.current.contains(anchor) || wrapper.current.contains(event.target)) {
				event.preventDefault();
			} else if (dirty || saving) {
				event.preventDefault();
				setProblem('Save or cancel this passage before leaving.');
			} else {
				dismiss();
			}
		}
		/**
		 * Keep the editor mounted while the browser returns to its history entry.
		 * Older hash bookmarks have no index, so restore their address in place.
		 * @param {Event} event Cancellable navigation request from the Vault router.
		 */
		function guardHistory(event) {
			if (!dirty && !saving) return;
			event.preventDefault();
			if (location.href === path) {
				restoring = false;
				return;
			}
			if (restoring) return;
			const delta = (state?.vaultIndex ?? 0) - (history.state?.vaultIndex ?? 0);
			if (delta) {
				restoring = true;
				history.go(delta);
			} else {
				history.replaceState(state, '', path);
			}
			setProblem('Save or cancel this passage before leaving.');
			(rendered.current || target.current)?.scrollIntoView({ block: 'center' });
		}
		/** Keep the normal browser warning for closing or reloading a dirty tab. */
		function warn(event) {
			if (!dirty || saving) return;
			event.preventDefault();
			event.returnValue = true;
		}
		/** Leave Enter to the editor unless a save modifier is pressed. */
		function keyboard(event) {
			if (event.isComposing || event.defaultPrevented || saving) return;
			if (event.key === 'Escape' && !event.target.closest('.passage-link, select, dialog')) {
				event.preventDefault();
				dismiss();
			}
			if ((event.metaKey || event.ctrlKey) && ['Enter', 's'].includes(event.key)) {
				event.preventDefault();
				event.stopPropagation();
				saveFromKeyboard();
			}
		}
		document.addEventListener('click', guardLinks, true);
		window.addEventListener('vault:before-navigate', guardHistory);
		window.addEventListener('beforeunload', warn);
		window.addEventListener('keydown', keyboard, true);
		/** Detach the guards immediately after saving or leaving this passage. */
		return function release() {
			document.removeEventListener('click', guardLinks, true);
			window.removeEventListener('vault:before-navigate', guardHistory);
			window.removeEventListener('beforeunload', warn);
			window.removeEventListener('keydown', keyboard, true);
		};
	}

	// Tiptap owns the text node until a deliberate mode switch. Echoing draft
	// changes back into the editor would reset selection, undo and composition.
	useLayoutEffect(mount, [mode]);
	useLayoutEffect(follow, [preview, editor]);
	useEffect(protectDraft, [dirty, saving]);

	return (
		<>
			<div aria-hidden="true" ref={space} className="passage-space" />
			<Tag key={mode} hidden={preview} className={className} ref={target} />
			{preview && (renderPreview
				? <Tag className={className} ref={rendered}>{renderPreview(draft)}</Tag>
				: <Tag className={className} ref={rendered} dangerouslySetInnerHTML={{ __html: renderer.render(draft) }} />)}
			{createPortal(
				<div ref={bar} className="passage-tools" role="group" aria-label={label}>
					<EditorTools editor={preview ? null : editor} rich={rich} mode={preview ? 'preview' : mode} setMode={changeMode}
						ai={ai} source={source} saving={saving} save={save} dismiss={dismiss}
						unchanged={!dirty || (!personal && !value.trim())} />
					{problem && <div className="passage-problem" role="alert">{problem}</div>}
				</div>,
				document.body,
			)}
		</>
	);
}
