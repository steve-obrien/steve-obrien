import { navigateTo, usesPaths, vaultHref } from './navigation.js';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft } from '@phosphor-icons/react/dist/csr/ArrowLeft';
import { ArrowRight } from '@phosphor-icons/react/dist/csr/ArrowRight';
import { ArrowUpRight } from '@phosphor-icons/react/dist/csr/ArrowUpRight';
import { EnvelopeSimple } from '@phosphor-icons/react/dist/csr/EnvelopeSimple';
import { MagnifyingGlass } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { Pause } from '@phosphor-icons/react/dist/csr/Pause';
import { Play } from '@phosphor-icons/react/dist/csr/Play';
import { Terminal } from '@phosphor-icons/react/dist/csr/Terminal';
import { X } from '@phosphor-icons/react/dist/csr/X';
import { CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';
import { collections, currentWork, newIcon, pages, site, linkedin, mailingList } from './archive.js';
import { library, mantraExcerpt, workSection } from './library.js';
import { AiByline, Reflection } from './Credits.jsx';
import { PassageText, Passage, restorePassage, SectionNote } from './Passage.jsx';
import { letterMarkdown } from './markdown.js';
import { Books, ReadingRoom, NewWriting } from './ReadingRoom.jsx';
import { CompanyHistory, Discography } from './History.jsx';
import handwrittenName from './images/steve-obrien.svg';
import signature from './images/sig.png';
import notes from '../writing/sections.json';

const home = { id: 'vault', title: 'The Vault' };
const featuredMantra = mantraExcerpt('i-dont-know-is-a-superpower');
const writing = collections.find(isWriting);
const projects = collections.find(isProjects);
const navigation = [home, projects, writing, workSection, ...pages];
const sections = new Map();
const entries = new Map();
const routes = new Map();
const searchable = [];

/** Identify the shelf shared by the gallery and the main menu. */
function isWriting(section) {
	return section.id === 'writing';
}

/** Find the same Projects shelf for the masthead, home gallery and archive. */
function isProjects(section) {
	return section.id === 'projects';
}

for (const section of [...collections, ...library, ...pages]) {
	sections.set(section.id, section);
	searchable.push({
		title: section.title, kind: 'Section', href: '#' + section.id,
		aiCredit: section === workSection,
		image: section.cover || section.image || section.items[0]?.image, summary: notes[section.id] || section.intro, alias: section.navTitle || section.alias,
	});
	for (const project of section.active || []) {
		// Project stories already have a search result in their home collection.
		if (!project.href.startsWith('#')) searchable.push({ ...project, kind: project.line, image: project.logo });
	}
	for (const item of section.items) {
		if (item.id) {
			entries.set(item.id, { section, item });
			routes.set(section.id + '/' + item.id, item);
		}
		// Cross-links already have a canonical entry elsewhere in the archive.
		if (item.href?.startsWith('#')) continue;
		searchable.push({
			...item,
			summary: notes[section.id + '/' + item.id] || item.summary,
			aiCredit: section === workSection,
			kind: section.title + ' · ' + item.kind,
			href: entryUrl(section, item),
			image: item.logo || item.image || item.featureImage || section.cover,
		});
		for (const record of item.releases || []) {
			const songs = [];
			for (const [title] of record.tracks) songs.push(title);
			searchable.push({
				title: record.title, image: record.image, alias: songs.join(' '),
				kind: item.title + ' · ' + record.format + ' · ' + record.year,
				href: entryUrl(section, item),
			});
		}
	}
}

// Compute the text index once. The full work stream is much larger than the
// introductory pages and would otherwise be normalised on every key press.
for (const result of searchable) {
	const subjects = [result.title, result.alias, result.kind, result.letter?.title];
	const descriptions = [result.summary, ...(result.body || [])];
	for (const block of [...(result.roles || []), ...(result.layers || [])]) {
		subjects.push(block.title);
		descriptions.push(notes[block.slug]);
	}
	result.subject = normalise(subjects.join(' '));
	result.description = normalise(descriptions.join(' '));
}

// Old bookmarks go to the original writing or media, without a second retelling.
const formerRoutes = new Map([
	['now', 'projects'],
	['work-with-me', 'work'],
	['music/musician', 'mantras/the-session-musician'],
	['music/inexrock', 'music/in-extremis'],
	['brains/why-brains', 'brains'],
	['brains/context', 'articles/how-we-escape-the-context-window'],
	['coding/tiny-transformer', 'articles/building-a-tiny-language-model-from-scratch'],
	['robotics/in-your-hand', 'robotics'],
	['robotics/bodies', 'robotics'],
	['writing/constraints', 'mantras/challenge-constraints'],
]);

/**
 * Return an original publication link or an offline-safe address for a local story.
 * @param {object} section Collection containing the story.
 * @param {object} item Story or external reference.
 * @returns {string} Destination usable in a regular anchor.
 */
function entryUrl(section, item) {
	return item.href || '#' + section.id + '/' + item.id;
}

/**
 * Resolve website paths and older Vault bookmarks against the same catalogue.
 * A path takes precedence over an in-page anchor such as a repeated mantra slug.
 * @param {Location | URL} address Address bar or a saved link.
 * @returns {{ section: object, item?: object, filters: URLSearchParams }} Active section, story and filters.
 */
export function readRoute(address = window.location) {
	const pathname = usesPaths(address)
		? address.pathname.replace(/(?:\/index)?\.html?$/i, '').replace(/^\/|\/+$/g, '')
		: '';
	const [fragment, query] = address.hash.slice(1).split('?');
	const requested = pathname || fragment.replace(/\/+$/, '');
	const path = formerRoutes.get(requested) || requested;
	const [id] = path.split('/');
	const section = sections.get(id) || home;
	return { section, item: routes.get(path), filters: new URLSearchParams(pathname ? address.search : query) };
}

/**
 * Keep ordinary clicks on Vault pages in the current document. Leave downloads,
 * external links, in-page anchors and modified clicks to the browser.
 * @param {MouseEvent} event Document click after the editor's draft guard.
 */
function followLink(event) {
	if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	const link = event.target.closest('a[href^="/"]');
	if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin || link.hash) return;
	const path = link.pathname.slice(1).replace(/\/+$/, '');
	if (path && !sections.has(path) && !routes.has(path) && !formerRoutes.has(path)) return;
	event.preventDefault();
	navigateTo(link.pathname + link.search);
}

/**
 * Signal when a link leaves the local example, including in the search results.
 * @param {{href: string, size?: number | string}} props Target URL and icon size in pixels or CSS units.
 * @returns {JSX.Element} Directional icon hidden from assistive technology.
 */
function Direction({ href, size = 21 }) {
	const Icon = href.startsWith('#') ? ArrowRight : ArrowUpRight;
	return <Icon size={size} weight="light" aria-hidden="true" />;
}

/**
 * Create navigation links with one shared current-page treatment.
 * @param {object} page Destination from the site or collection navigation.
 * @param {string} current Current destination id.
 * @returns {JSX.Element} Navigation anchor.
 */
function navLink(page, current) {
	return (
		<a key={page.id} href={vaultHref('#' + page.id)} aria-current={page.id === current ? 'page' : undefined}>
			{page.navTitle || page.title}
		</a>
	);
}

/**
 * Keep personal information and search outside the subject collections.
 * @param {{section: object, openSearch: Function}} props Current location and dialog opener.
 * @returns {JSX.Element} Shared masthead.
 */
function Masthead({ section, openSearch }) {
	const [more, setMore] = useState(false);
	const isCollection = section.cover && !navigation.includes(section);
	const active = ['articles', 'mantras'].includes(section.id) ? 'writing' : isCollection ? home.id : section.id;
	const primary = [];
	const topics = [];
	for (const page of navigation) primary.push(navLink(page, active));
	for (const topic of collections) {
		if (!navigation.includes(topic)) topics.push(navLink(topic, section.id));
	}

	/** Expand or collapse the secondary destinations on narrow screens. */
	function toggleMore() {
		setMore(!more);
	}

	/** Close the extra navigation after a destination has been selected. */
	function closeMore(event) {
		if (event.target.closest('a')) setMore(false);
	}

	return (
		<header className="masthead">
			<div className="topline wrap">
				<button className="utility" type="button" onClick={openSearch} aria-label="Search the Vault" aria-haspopup="dialog">
					<MagnifyingGlass size={21} aria-hidden="true" />
					<span>Search</span>
				</button>
				<a className="name" href={vaultHref('#vault')} aria-label="Steve O’Brien, home">
					<img src={handwrittenName} width="936" height="320" alt="Steve O’Brien" />
				</a>
				<a className="utility" href={mailingList} aria-label="Mailing list">
					<EnvelopeSimple size={22} aria-hidden="true" />
					<span>Mailing list</span>
				</a>
			</div>
			<nav className="main-nav" aria-label="Main" onClick={closeMore}>
				{primary.slice(0, 3)}
				<button type="button" aria-expanded={more} aria-controls="personal" onClick={toggleMore}>
					More <CaretDown size={13} aria-hidden="true" />
				</button>
				<div id="personal" className={more ? 'expanded' : ''}>{primary.slice(3)}</div>
			</nav>
			{isCollection && <nav className="section-nav" aria-label="Collections">{topics}</nav>}
		</header>
	);
}

/**
 * Keep the promise and deployment command still while the sign-off changes.
 * The link retains one accessible name throughout the animation.
 * @param {{project: object, paused: boolean}} props Platform and playback choice.
 * @returns {JSX.Element} Headline and supporting lines for the full-screen cover.
 */
function PlatformPitch({ project, paused }) {
	const [index, setIndex] = useState(0);

	/** Switch sign-offs between fades without a timer or background updates. */
	function advance() {
		setIndex((index + 1) % project.signoffs.length);
	}

	return (
		<div className="venture-label">
			<span className="platform-brand"><img className="brand" src={project.logo} alt="" />{project.title}</span>
			<h2 className="cover-title">{project.kind}.</h2>
			<p>{project.buildLine} <span>{project.hostingLine}</span></p>
			<span className="deploy-link">
				<Terminal size="1.15em" aria-hidden="true" />
				<code>db3 deploy</code>
				<Direction href={project.href} size="1.2em" />
			</span>
			<span className="sr-only">{project.signoffs.join(' ')}</span>
			<span aria-hidden="true" className="pitch-signoff" data-paused={paused} onAnimationIteration={advance}>
				{project.signoffs[index]}
			</span>
		</div>
	);
}

/**
 * Let the browser choose the illustrated composition before downloading it.
 * The mark, heading and description remain legible and selectable at any size.
 * @param {{project: object, paused?: boolean}} props Current work and optional pause state.
 * @returns {JSX.Element} A single link to the Vault story or the project's own site.
 */
function ProjectCover({ project, paused = false }) {
	return (
		<a href={vaultHref(project.href)} className={'cover venture ' + project.id}>
			<picture>
				{project.panorama && <source media="(min-aspect-ratio: 1/1)" srcSet={project.panorama} />}
				<img src={project.cover} width="1536" height="1024" loading={project.panorama ? 'eager' : 'lazy'} alt="" />
			</picture>
			{project.panorama ? <PlatformPitch project={project} paused={paused} /> : (
				<>
					<div className="venture-label">
						<img className="brand" src={project.logo} alt="" />
						<h2 className="cover-title">{project.title}</h2>
						<p>{project.line}</p>
						{project.credit && <span className="venture-credit">{project.credit}</span>}
					</div>
					<ArrowUpRight className="cover-arrow" size={31} weight="light" aria-hidden="true" />
				</>
			)}
		</a>
	);
}

/**
 * Feature db3.ai across the opening screen, followed directly by the other projects.
 * @returns {JSX.Element} Featured project followed by the marketing covers.
 */
function Latest() {
	const [platform, ...marketing] = currentWork;
	const [paused, setPaused] = useState(false);
	const Control = paused ? Play : Pause;
	const covers = [];
	for (const project of marketing) covers.push(<ProjectCover key={project.id} project={project} />);

	/** Keep the playback control independent of the cover’s navigation link. */
	function toggleSignoff() {
		setPaused(!paused);
	}

	return (
		<>
			<section className="latest" aria-label="Featured project">
				<ProjectCover project={platform} paused={paused} />
				<button className="pitch-toggle" type="button" onClick={toggleSignoff}
					aria-label={paused ? 'Resume db3 taglines' : 'Pause db3 taglines'}>
					<Control size={17} weight="fill" aria-hidden="true" />
				</button>
			</section>
			<div className="wrap ventures">{covers}</div>
		</>
	);
}

/**
 * Feature both books with the current projects, ahead of the original
 * picture gallery and the latest pieces from the archive.
 * @returns {JSX.Element} Projects, books, the Vault and a sourced mantra.
 */
export function VaultGrid() {
	const covers = [];
	for (const section of collections) {
		covers.push(
			<a key={section.id} className={'cover ' + section.id} href={vaultHref('#' + section.id)}>
				<img src={section.cover} loading="lazy" alt="" />
				<span className="cover-title">{section.title}</span>
				<ArrowRight className="cover-arrow" size={34} weight="light" aria-hidden="true" />
			</a>,
		);
	}

	return (
		<>
			<h1 className="sr-only">Steve O’Brien</h1>
			<Latest />
			<div className="wrap home-books">
				<Books />
			</div>
			<section className="wrap vault" aria-labelledby="vault-heading">
				<div className="vault-divider" aria-hidden="true">
					<svg viewBox="0 0 62 12" width="62" height="12" fill="none">
						<path d="M1 6Q6 0 11 6T21 6T31 6T41 6T51 6T61 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
					</svg>
				</div>
				<h2 id="vault-heading">The Vault</h2>
				<div className="gallery">
					{covers}
					<a className="cover company-cover" href={vaultHref('#about/' + newIcon.id)}>
						<span className="caption">Past work · 2006–2026</span>
						<img src={newIcon.logo} alt="" loading="lazy" />
						<span className="cover-title">{newIcon.title}</span>
						<ArrowRight className="cover-arrow" size={34} weight="light" aria-hidden="true" />
					</a>
				</div>
			</section>
			<NewWriting />
			<section className="welcome">
				<SectionNote slug="vault" />
				<h2>{featuredMantra.title}</h2>
				<Passage source={featuredMantra.sourceField} text={featuredMantra.summary} label="Edit mantra excerpt">
					<PassageText>{featuredMantra.summary}</PassageText>
				</Passage>
				<a className="text-link" href={vaultHref(featuredMantra.href)}>{featuredMantra.kind} <Direction href={featuredMantra.href} /></a>
				<img className="signature" src={signature} alt="Steve" loading="lazy" />
			</section>
		</>
	);
}

/**
 * Keep the same source links and editing controls on all collection lists.
 * @param {{section: object, items: object[], heading?: 'h2'|'h3'}} props List and heading level.
 * @returns {JSX.Element} Linked entries in editorial order.
 */
function EntryList({ section, items, heading: Heading = 'h2' }) {
	const rows = [];
	for (const item of items) {
		const to = entryUrl(section, item);
		rows.push(
			<li key={to}>
				<Passage source={item.sourceField} text={item.summary} label={'Edit excerpt · ' + item.title}>
					<a className="listing" href={vaultHref(to)}>
						{to === '#work-stream' ? <AiByline /> : <span className="caption">{item.kind}</span>}
						<div>
							<Heading>{item.logo && <img className="brand" alt="" src={item.logo} />}{item.title}</Heading>
							{item.summary && <PassageText>{item.summary}</PassageText>}
						</div>
						<Direction href={to} size={26} />
					</a>
				</Passage>
			</li>,
		);
	}
	return <ul className="more">{rows}</ul>;
}

/**
 * Give active products and books their own illustrated links. The archive
 * below keeps past work and experiments accessible by their original URLs.
 * @returns {JSX.Element} The public Projects page and offline equivalent.
 */
export function ProjectIndex() {
	const products = [];
	for (const project of projects.active) {
		products.push(
			<li key={project.id}>
				<a className="project-link" href={vaultHref(project.href)}>
					<img className={'project-print print-' + project.id} src={project.cover} width="1536" height="1024" alt="" />
					<div>
						<h2>{project.title} <Direction href={project.href} size={22} /></h2>
						<p>{project.line}</p>
						{project.credit && <span className="project-credit">{project.credit}</span>}
					</div>
				</a>
			</li>,
		);
	}
	return (
		<article className="content library-index project-index">
			<header className="shelf-heading">
				<h1>Active projects</h1>
				<nav aria-label="Project updates">
					<a href={vaultHref('#work-stream')}>Work stream <Direction href="#work-stream" size={18} /></a>
				</nav>
			</header>
			<SectionNote slug="projects" />
			<ul className="active-projects">{products}</ul>
			<h2 className="shelf-subhead">Books</h2>
			<Books heading="h3" />
			<h2 className="shelf-subhead">Other projects</h2>
			<EntryList section={projects} items={projects.items} heading="h3" />
		</article>
	);
}

/**
 * Render the editorial lead separately from the other material in a collection.
 * @param {{section: object}} props Topic or personal page with an ordered list of items.
 * @returns {JSX.Element} A curated feature and reading list.
 */
function Collection({ section }) {
	const [lead, ...rest] = section.items;
	const href = entryUrl(section, lead);
	return (
		<article className={'collection content ' + section.id}>
			<header className="intro">
				<h1>{section.title}</h1>
				<SectionNote slug={section.id} />
			</header>
			<Passage source={lead.sourceField} text={lead.summary} label="Edit mantra excerpt">
				<a className="feature" href={vaultHref(href)}>
					<img className="feature-image" src={lead.featureImage || lead.image} alt={lead.alt} />
					<div>
						<span className="caption">{lead.kind}</span>
						<h2>{lead.logo && <img className="brand" alt="" src={lead.logo} />}{lead.title}</h2>
						{lead.summary && <PassageText>{lead.summary}</PassageText>}
						<span className="text-link">
							{lead.label}
							<Direction href={href} />
						</span>
					</div>
				</a>
			</Passage>
			{lead.releases && <Discography records={lead.releases} />}
			<EntryList section={section} items={rest} />
		</article>
	);
}

/**
 * Let visitors browse the photographs in their original proportions.
 * The current picture changes only on request and is announced by its caption.
 * @param {{photos: Array<{src: string, alt: string}>, source: string}} props Local files and their public credit.
 * @returns {JSX.Element} A manual photo album with previous and next controls.
 */
function Album({ photos, source }) {
	const [index, setIndex] = useState(0);
	const current = photos[index];

	/** Wrap from the first photograph to the end of the album. */
	function previous() {
		setIndex((index + photos.length - 1) % photos.length);
	}

	/** Continue from the last photograph to the beginning. */
	function next() {
		setIndex((index + 1) % photos.length);
	}

	return (
		<figure className="album" aria-label="In Extremis photographs">
			<img src={current.src} alt={current.alt} />
			<figcaption>
				<button type="button" onClick={previous} aria-label="Previous photograph"><ArrowLeft size={22} /></button>
				<span aria-live="polite" aria-atomic="true">
					<span className="caption">{index + 1} / {photos.length}</span>
					<span className="sr-only">{current.alt}</span>
				</span>
				<button type="button" onClick={next} aria-label="Next photograph"><ArrowRight size={22} /></button>
				<a className="caption" href={source}>In Extremis on BandMix</a>
			</figcaption>
		</figure>
	);
}

/**
 * Keep each description editable independently of its heading and connectors.
 * @param {{title: string, slug: string, icon: React.ElementType}} block A role or application layer.
 * @returns {JSX.Element} One labelled block in the diagram.
 */
function softwareBlock({ title, slug, icon: Icon }) {
	return (
		<li key={slug}>
			<h3><Icon size={24} aria-hidden="true" />{title}</h3>
			<SectionNote slug={slug} subject={title + ' description'} />
		</li>
	);
}

/**
 * Connect the four roles to the reader’s app, db3 Cloud and db3 Framework.
 * @param {{title: string, roles: object[], layers: object[]}} props Diagram in reading order.
 * @returns {JSX.Element} Team, application and platform.
 */
function SoftwareTeam({ title, roles, layers }) {
	return (
		<section className="software-team" aria-labelledby="software-team-heading">
			<h2 id="software-team-heading">{title}</h2>
			<ul className="team-roles">{roles.map(softwareBlock)}</ul>
			<ol className="team-layers">{layers.map(softwareBlock)}</ol>
		</section>
	);
}

/**
 * Present media and source links without filling the page with a biography
 * or an invented first-person account. Only attributed excerpts go here.
 * @param {{section: object, item: object}} props Owning section and chosen piece.
 * @returns {JSX.Element} Local reading view.
 */
export function Story({ section, item }) {
	const related = entries.get(item.related);
	const excerpt = item.excerpt;
	const noteSlug = section.id + '/' + item.id;
	const note = <SectionNote slug={noteSlug} subject={item.noteSubject} renderer={item.letter ? letterMarkdown : undefined} />;
	const media = item.photos
		? <Album photos={item.photos} source={item.action[1]} />
		: item.image && <img className="story-image" src={item.image} alt={item.alt} />;
	const links = [];
	for (const link of [item.action, item.source]) {
		if (!link) continue;
		const [label, href] = link;
		links.push(<a key={href} className="text-link" href={vaultHref(href)}>{label} <Direction href={href} /></a>);
	}

	return (
		<article className={'story ' + section.id}>
			<header className="intro">
				<a className="back" href={vaultHref('#' + section.id)}>
					<ArrowLeft size={16} aria-hidden="true" /> {section.title}
				</a>
				<h1>{item.wordmark
					? <img className="wordmark" src={item.wordmark} alt={item.title} />
					: <>{item.logo && <img className="brand" alt="" src={item.logo} />}{item.title}</>}</h1>
				{!item.roles && <div className="caption">{item.kind}</div>}
			</header>
			{item.roles && <SoftwareTeam title={item.kind} roles={item.roles} layers={item.layers} />}
			{item.releases && <Discography records={item.releases} />}
			{!item.imageAfterText && media}
			<div className="prose">
				{item.letter && notes[noteSlug] ? (
					<section className="project-letter" aria-labelledby="letter-heading">
						<h2 id="letter-heading">{item.letter.title}</h2>
						<p className="letter-byline">{item.letter.author}</p>
						{note}
					</section>
				) : note}
				{item.milestones && <CompanyHistory company={item} />}
				{excerpt && <Passage source={excerpt.sourceField} text={excerpt.summary} label="Edit mantra excerpt">
					<figure className="reflection">
						<figcaption><a href={vaultHref(excerpt.href)}>{excerpt.kind} · {excerpt.title}</a></figcaption>
						<PassageText as="blockquote">{excerpt.summary}</PassageText>
					</figure>
				</Passage>}
				{item.reflection && <Passage source={item.reflection.source} text={item.reflection.comment.quote} label="Edit Steve’s reflection">
					<Reflection comment={item.reflection.comment} href={item.reflection.href} />
				</Passage>}
				{links.length > 0 && <div className="actions">{links}</div>}
				{item.imageAfterText && media}
				{related && (
					<a className="related" href={vaultHref(entryUrl(related.section, related.item))}>
						<span className="caption">From {related.section.title}</span>
						<span>{related.item.title}</span>
						<ArrowRight size={26} weight="light" aria-hidden="true" />
					</a>
				)}
			</div>
		</article>
	);
}

/**
 * Normalise punctuation and casing so a straight apostrophe finds a curly one.
 * @param {string} text Query or source copy.
 * @returns {string} Lowercase text for the local index.
 */
function normalise(text) {
	return text.toLowerCase().replace(/[’']/g, '').trim();
}

/**
 * Keep the main subject and its projects ahead of passing mentions in essays.
 * Match AI as a whole word to avoid finding it inside longer words.
 * @param {string} query Normalised search input, or an empty string to browse.
 * @returns {object[]} Matching entries in editorial order within each group.
 */
function findEntries(query) {
	const subjects = [];
	const mentions = [];
	const ai = /\bai\b|artificial intelligence/;
	for (const entry of searchable) {
		if (!query) {
			if (entry.kind === 'Section') subjects.push(entry);
			continue;
		}
		const { subject, description } = entry;
		if (query === 'ai' ? ai.test(subject) : subject.includes(query)) subjects.push(entry);
		else if (query === 'ai' ? ai.test(description) : description.includes(query)) mentions.push(entry);
	}
	return subjects.concat(mentions);
}

/**
 * Use native dialog focus management and a local index, also when opened offline.
 * @param {{dialogRef: object}} props The dialog shared with the masthead trigger.
 * @returns {JSX.Element} Filterable list with native links and escape-to-close.
 */
function Search({ dialogRef }) {
	const [term, setTerm] = useState('');
	const query = normalise(term);
	const results = [];
	for (const result of findEntries(query)) {
		results.push(
			<li key={result.kind + result.href}>
				<a href={vaultHref(result.href)} onClick={close}>
					{result.image && <img alt="" className={result.logo ? 'mark' : undefined} src={result.image} />}
					{result.folio && <span aria-hidden="true" className="search-folio">{result.folio}</span>}
					<div>
						{result.aiCredit && <AiByline compact />}
						{result.kind !== 'Section' && <span className="caption">{result.kind}</span>}
						<span>{result.title}</span>
					</div>
					<Direction href={result.href} />
				</a>
			</li>,
		);
	}

	/** Release focus to the invoking control, also when the chosen URL is unchanged. */
	function close() {
		dialogRef.current.close();
	}

	/** Clear the previous query on every dismissal, including Escape. */
	function reset() {
		setTerm('');
	}

	/** @param {Event} event Native search input update. */
	function filter(event) {
		setTerm(event.target.value);
	}

	/** @param {MouseEvent} event Close on a backdrop click, never on dialog content. */
	function dismissOutside(event) {
		if (event.target === event.currentTarget) close();
	}

	return (
		<dialog ref={dialogRef} aria-label="Search the Vault" onClose={reset} onClick={dismissOutside}>
			<div className="search-box">
				<div className="search-controls">
					<MagnifyingGlass size={25} aria-hidden="true" />
					<input type="search" placeholder="Search the Vault" aria-label="Search the Vault" value={term} onChange={filter} />
					<button type="button" aria-label="Close search" onClick={close}><X size={24} /></button>
				</div>
				<p className="caption" role="status">
					{query ? results.length + (results.length === 1 ? ' result' : ' results') : 'Browse by section'}
				</p>
				{results.length ? <ul>{results}</ul> : <p className="empty">Try “guitar”, “intelligence” or “GrowthScout”.</p>}
			</div>
		</dialog>
	);
}

/**
 * Support browser history and direct URLs even when the whole site is one file.
 * @param {{initialRoute?: ReturnType<typeof readRoute>}} props Page selected by the static renderer.
 * @returns {JSX.Element} The active location with shared navigation and search.
 */
export function App({ initialRoute }) {
	const [{ section, item, filters }, setRoute] = useState(initialRoute || readRoute);
	const dialog = useRef(null);
	const main = useRef(null);
	const previous = useRef(null);

	/**
	 * Move keyboard focus past navigation without changing the story's address.
	 * @param {Event} event Skip-link activation.
	 */
	function skipNavigation(event) {
		event.preventDefault();
		main.current.focus();
		main.current.scrollIntoView();
	}

	/** Open the search panel with the query input ready for typing. */
	function openSearch() {
		dialog.current.showModal();
		dialog.current.querySelector('input').focus();
	}

	/** Subscribe to website navigation, browser history and offline bookmarks. */
	function observeHistory() {
		/** Give an active draft the chance to stop the route change before React unmounts it. */
		function navigate() {
			if (import.meta.env.DEV && !window.dispatchEvent(new Event('vault:before-navigate', { cancelable: true }))) return;
			if (dialog.current.open) dialog.current.close();
			setRoute(readRoute());
		}

		/** Remove the history listener before re-mounting the application. */
		function unsubscribe() {
			document.removeEventListener('click', followLink);
			window.removeEventListener('vault:navigate', navigate);
			window.removeEventListener('popstate', navigate);
			window.removeEventListener('hashchange', navigate);
		}

		if (usesPaths()) document.addEventListener('click', followLink);
		window.addEventListener('vault:navigate', navigate);
		window.addEventListener('popstate', navigate);
		window.addEventListener('hashchange', navigate);
		return unsubscribe;
	}

	/** Start each piece at the top, restoring the reader's place in long indexes. */
	function presentPage() {
		document.title = (item || section).title + ' — Steve O’Brien';
		if (import.meta.env.MODE === 'pages') {
			const path = section === home ? '/' : '/' + section.id + (item ? '/' + item.id : '');
			document.querySelector('link[rel="canonical"]').href = site + path;
		}
		const last = previous.current;
		previous.current = { section, item };
		if (last?.section === section && last.item === item) return;
		if (import.meta.env.DEV && restorePassage(main.current)) return;
		if (last?.item && last.section === section && !item && library.includes(section)) {
			const target = vaultHref(entryUrl(section, last.item));
			for (const link of main.current.querySelectorAll('li a')) {
				if (link.getAttribute('href')?.split('?')[0] !== target) continue;
				link.focus({ preventScroll: true });
				link.scrollIntoView({ block: 'center' });
				return;
			}
		}
		window.scrollTo(0, 0);
		if (last || section !== home || window.location.hash) main.current.focus({ preventScroll: true });
	}

	useEffect(observeHistory, []);
	useLayoutEffect(presentPage, [section, item]);

	return (
		<>
			<a className="skip" href="#content" onClick={skipNavigation}>Skip to content</a>
			<Masthead section={section} openSearch={openSearch} />
			<main id="content" tabIndex="-1" ref={main}>
				{section.id === home.id ? <VaultGrid />
					: section === projects && !item ? <ProjectIndex />
					: section === writing || library.includes(section) ? <ReadingRoom key={item?.id || section.id} section={section} item={item} filters={filters} />
					: item ? <Story key={item.id} section={section} item={item} /> : <Collection section={section} />}
			</main>
			<footer>
				<div className="footer-links wrap">
					<a className="footer-name" href={vaultHref('#vault')}>Steve O’Brien</a>
					<span>Bristol, UK</span>
					<nav aria-label="Elsewhere">
						<a href={vaultHref('#articles')}>Articles</a>
						<a href={vaultHref('#mantras')}>Mantras</a>
						<a href={vaultHref('#work-stream')}>Work stream</a>
						<a href={site + '/cv'}>CV</a>
						<a href="https://github.com/steve-obrien">GitHub</a>
						<a href={linkedin}>LinkedIn</a>
					</nav>
				</div>
				<div className="footer-credit">
					<a href="https://db3.ai/">Build and host your site with <span>db3.ai</span></a>
					<span aria-hidden="true">·</span>
					<a className="site-link" href={import.meta.env.MODE === 'pages' ? '/site/' : site + '/site/'} aria-label="Previous site">site</a>
				</div>
			</footer>
			<Search dialogRef={dialog} />
		</>
	);
}
