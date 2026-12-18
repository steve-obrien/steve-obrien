import { navigateTo, vaultHref } from './navigation.js';
import { useRef } from 'react';
import { ArrowRight } from '@phosphor-icons/react/dist/csr/ArrowRight';
import { X } from '@phosphor-icons/react/dist/csr/X';
import { workEntries, workDate, workKind, workText, workStreamDescription, projects } from './library.js';
import { ReaderHeading, TurnPage } from './Reader.jsx';
import { AiByline, Reflection } from './Credits.jsx';
import { PassageText, Passage } from './Passage.jsx';

const formats = [['', 'Everything'], ['daily', 'Daily notes'], ['weekly', 'Weekly reviews']];
// Pages already publishes these screenshots under their original URLs.
const files = import.meta.env.MODE === 'pages' ? null : import.meta.glob('../../../public/images/work-stream/**/*.{png,jpg,jpeg,webp}', {
	eager: true, import: 'default', query: '?inline',
});

/**
 * Keep the current project and format in the URL so that the same selection
 * works on reload, from a bookmark or when reading the adjacent note.
 * @param {string} kind Optional daily or weekly filter.
 * @param {string} project Exact public project label, or all projects.
 * @param {string} [slug] Optional note in the current sequence.
 * @returns {string} Standalone work stream route.
 */
function workUrl(kind, project, slug) {
	const query = new URLSearchParams();
	if (kind) query.set('kind', kind);
	if (project) query.set('project', project);
	return '#work-stream' + (slug ? '/' + slug : '') + (query.size ? '?' + query : '');
}

/**
 * Show each diagram in place, preserving the labels, order and qualifications.
 * @param {{diagram: object}} props Source work entry diagram.
 * @returns {JSX.Element} Responsive ordered technical explanation.
 */
function Diagram({ diagram }) {
	const steps = [];
	for (const [i, step] of diagram.steps.entries()) {
		steps.push(
			<li key={step.title}>
				<div className="caption">{i + 1} / {step.label}</div>
				<h3>{step.title}</h3>
				<p>{step.detail}</p>
			</li>,
		);
	}
	return (
		<figure className="work-diagram">
			<div className="caption">{diagram.label}</div>
			<h2>{diagram.title}</h2>
			<p>{diagram.intro}</p>
			<ol>{steps}</ol>
			<p><strong>{diagram.result}</strong></p>
			<figcaption>{diagram.caption}</figcaption>
		</figure>
	);
}

/**
 * The screenshot is bundled locally. A native dialog keeps keyboard focus and
 * allows a full-resolution view without opening another page or a data URL.
 * @param {{shot: object}} props Screenshot description, dimensions and caption.
 * @returns {JSX.Element} Captioned inline picture and zoomed view.
 */
function Screenshot({ shot }) {
	const dialog = useRef(null);
	const src = files ? files['../../../public' + shot.src] : shot.src;

	/** Open a full-size version of the selected work image. */
	function expand() {
		dialog.current.showModal();
	}

	/** Dismiss the expanded view and return focus to its opener. */
	function close() {
		dialog.current.close();
	}

	return (
		<figure className="note-photo">
			<button type="button" onClick={expand} aria-label={'Enlarge ' + shot.alt}>
				<img src={src} alt={shot.alt} width={shot.width} height={shot.height} loading="lazy" />
			</button>
			<figcaption>{shot.caption}</figcaption>
			<dialog ref={dialog} aria-label={shot.alt} className="enlarged">
				<button type="button" aria-label="Close image" onClick={close}><X size={24} /></button>
				<img src={src} alt={shot.alt} />
			</dialog>
		</figure>
	);
}

/**
 * Preserve the separation between automated summaries and Steve’s own words.
 * @param {{item: object, source: object}} props Project update, source and optional reflection.
 * @returns {JSX.Element} Project heading, report and supporting evidence.
 */
function Highlight({ item, source }) {
	const pictures = [];
	for (const shot of item.screenshots || []) pictures.push(<Screenshot key={shot.src} shot={shot} />);
	const later = item.comment;
	return (
		<section>
			<Passage source={{ ...source, field: source.field + '.title' }} text={item.title} label="Edit heading">
				<PassageText as="h2">{item.title}</PassageText>
			</Passage>
			<Passage source={{ ...source, field: source.field + '.detail' }} text={item.detail}>
				<PassageText>{item.detail}</PassageText>
			</Passage>
			{later?.quote && <Passage source={{ ...source, field: source.field + '.comment.quote' }} text={later.quote} label="Edit Steve’s reflection">
				<Reflection comment={later} />
			</Passage>}
			{pictures}
		</section>
	);
}

/**
 * Display the full daily note or weekly review with a path back to the same
 * filtered index and links to the other entries about each project.
 * @param {object} props Note, filtered sequence, format and project.
 * @returns {JSX.Element} Individual work journal page.
 */
function WorkNote({ note, visible, kind, project }) {
	const paragraphs = [];
	const sources = [];
	const related = [];
	const closing = [];
	const minutes = Math.max(1, Math.ceil(workText(note).join(' ').trim().split(/\s+/).length / 220));
	const index = visible.indexOf(note);
	const previous = visible[index - 1];
	const next = index >= 0 && visible[index + 1];
	const back = ['Work stream', workUrl(kind, project)];
	const source = { type: 'work', slug: note.slug };
	for (const [i, text] of note.paragraphs.entries()) {
		paragraphs.push(<Passage key={i} source={{ ...source, field: 'paragraphs.' + i }} text={text}><PassageText>{text}</PassageText></Passage>);
		if (i === 0 && note.diagram) paragraphs.push(<Diagram key="diagram" diagram={note.diagram} />);
	}
	for (const [i, item] of (note.highlights || []).entries()) {
		sources.push(<Highlight key={i} item={item} source={{ ...source, field: 'highlights.' + i }} />);
	}
	for (const [i, text] of (note.closingParagraphs || []).entries()) {
		closing.push(<Passage key={i} source={{ ...source, field: 'closingParagraphs.' + i }} text={text}><PassageText>{text}</PassageText></Passage>);
	}
	for (const name of note.projects) related.push(<a key={name} href={vaultHref(workUrl('', name))}>{name}</a>);

	return (
		<article className="reader work-note">
			<ReaderHeading title={note.title} summary={note.summary} back={back} byline={<AiByline />} source={source}
				meta={workKind(note) + ' · ' + workDate(note) + ' · ' + minutes + ' min read'} />
			<div className="copy">{paragraphs}{sources}{closing}</div>
			<nav className="project-links" aria-label="More on these projects">{related}</nav>
			{note.technicalTags?.length > 0 && <p className="tags">{note.technicalTags.join(' · ')}</p>}
			<TurnPage byline={<AiByline compact />} previous={previous && [previous.title, workUrl(kind, project, previous.slug)]}
				next={next && [next.title, workUrl(kind, project, next.slug)]} index={['Back to the work stream', back[1]]} />
		</article>
	);
}

/**
 * Filter public journal records by format and project without changing their
 * editorial order. The controls also work when opened directly from a file.
 * @param {{note?: object, filters: URLSearchParams}} props Current record and URL selection.
 * @returns {JSX.Element} Diary index or selected report.
 */
export function WorkStream({ note, filters }) {
	const kind = ['daily', 'weekly'].includes(filters.get('kind')) ? filters.get('kind') : '';
	const project = projects.includes(filters.get('project')) ? filters.get('project') : '';
	const visible = [];
	for (const entry of workEntries) {
		if (kind && kind !== entry.kind) continue;
		if (project && !entry.projects.includes(project)) continue;
		visible.push(entry);
	}
	if (note) return <WorkNote note={note} visible={visible} project={project} kind={kind} />;

	/**
	 * Keep a chosen format while changing the active project.
	 * @param {Event} event Project picker change.
	 */
	function chooseProject(event) {
		navigateTo(workUrl(kind, event.target.value));
	}

	const choices = [];
	const tabs = [];
	const rows = [];
	for (const name of projects) choices.push(<option key={name} value={name}>{name}</option>);
	for (const [value, label] of formats) {
		tabs.push(<a key={value} href={vaultHref(workUrl(value, project))} aria-current={kind === value ? 'page' : undefined}>{label}</a>);
	}
	for (const entry of visible) {
		rows.push(
			<li key={entry.slug} className={entry.kind}>
				<a className="listing" href={vaultHref(workUrl(kind, project, entry.slug))}>
					<div className="work-when">
						<span className="caption">{workKind(entry)}</span>
						<span>{workDate(entry)}</span>
						<AiByline compact />
					</div>
					<div>
						<h2>{entry.title}</h2>
						<p>{entry.summary}</p>
						<p className="project-names">{entry.projects.join('  /  ')}</p>
					</div>
					<ArrowRight weight="light" size={24} aria-hidden="true" />
				</a>
			</li>,
		);
	}

	return (
		<section className="content work-index">
			<header className="intro"><h1>Work stream</h1><p>{workStreamDescription}</p></header>
			<div className="work-filters">
				<nav aria-label="Filter by format">{tabs}</nav>
				<select aria-label="Filter by project" value={project} onChange={chooseProject}>
					<option value="">All projects</option>{choices}
				</select>
			</div>
			<div className="entry-count caption" role="status">{visible.length} {visible.length === 1 ? 'entry' : 'entries'}</div>
			{rows.length ? <ol>{rows}</ol> : <p>No entries match both filters. <a className="text-link" href={vaultHref('#work-stream')}>Show everything</a></p>}
		</section>
	);
}
