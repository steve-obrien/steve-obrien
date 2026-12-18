import { vaultHref } from './navigation.js';
import { ArrowRight } from '@phosphor-icons/react/dist/csr/ArrowRight';
import { ArrowLeft } from '@phosphor-icons/react/dist/csr/ArrowLeft';
import { ArrowUpRight } from '@phosphor-icons/react/dist/csr/ArrowUpRight';
import { bookTitle, cover, formatWorkDate, getChildArticles, listedArticles, mantras, mantraGroups, readerLink, workEntries, workDate } from './library.js';
import { intelligence } from './archive.js';
import { AiByline } from './Credits.jsx';
import { PassageText, Passage, SectionNote } from './Passage.jsx';
import { ReaderHeading, TurnPage } from './Reader.jsx';
import { Article } from './Article.jsx';
import { WorkStream } from './WorkStream.jsx';

/**
 * Surface the most recent article and diary entry alongside the manuscript.
 * The picture gallery keeps its original reading order above this row.
 * @returns {JSX.Element} Direct entry points from the Vault homepage.
 */
export function NewWriting() {
	const article = listedArticles[0];
	const note = workEntries[0];
	return (
		<aside className="wrap new-writing" aria-label="From the archive">
			<a href={vaultHref('#mantras')}>
				<img src={cover} alt="" loading="lazy" />
				<div><span className="caption">{mantras.length} mantras</span><h2>{bookTitle}</h2></div>
			</a>
			{article && <a href={vaultHref('#articles/' + article.slug)}>
				<div><span className="caption">Article · {formatWorkDate(article.date)}</span><h2>{article.title}</h2></div>
			</a>}
			{note && <a href={vaultHref('#work-stream/' + note.slug)}>
				<div>
					<span className="caption">Work stream · {workDate(note)}</span>
					<AiByline compact />
					<h2>{note.title}</h2>
				</div>
			</a>}
		</aside>
	);
}

/**
 * Show only standalone articles and series openers. The lesson list is
 * available immediately from the course rather than crowding out other essays.
 * @returns {JSX.Element} Chronological article index.
 */
function ArticleList() {
	const rows = [];
	for (const article of listedArticles) {
		const lessons = getChildArticles(article.slug);
		rows.push(
			<li key={article.slug}>
				<Passage source={{ type: 'article', slug: article.slug, field: 'description' }}
					text={article.description} label="Edit summary">
					<a className="listing" href={vaultHref('#articles/' + article.slug)}>
						<span className="caption">
							<time dateTime={article.date}>{formatWorkDate(article.date)}</time>
							<span>{lessons.length ? lessons.length + ' lessons' : article.readingTime}</span>
						</span>
						<div><h2>{article.title}</h2><PassageText>{article.description}</PassageText></div>
						<ArrowRight weight="light" size={26} aria-hidden="true" />
					</a>
				</Passage>
			</li>,
		);
	}
	return <ul className="article-list">{rows}</ul>;
}

/**
 * Share the same two manuscripts, covers and reading links between Projects
 * and Writing. Each title sits one level below its containing heading.
 * @param {{heading?: 'h2'|'h3'}} props Heading level for the two book titles.
 * @returns {JSX.Element} The two linked book covers and their captions.
 */
export function Books({ heading: Heading = 'h2' }) {
	return (
		<section className="books" aria-label="Books">
			<a className="book-feature" href={vaultHref('#mantras')}>
				<div className="book-stage">
					<img className="jacket" src={cover} width="1024" height="1536" alt="" />
				</div>
				<div className="book-details">
					<span className="caption">An engineer’s perspective</span>
					<Heading>{bookTitle}</Heading>
					<span className="text-link">Read the {mantras.length} mantras <ArrowRight aria-hidden="true" /></span>
				</div>
			</a>
			<a className="book-feature" href={vaultHref('#brains/' + intelligence.id)}>
				<div className="book-stage hardback">
					<img src={intelligence.image} width="1024" height="1536" alt="" />
				</div>
				<div className="book-details">
					<span className="caption">{intelligence.kind}</span>
					<Heading>{intelligence.title}</Heading>
					<span className="text-link">About the book <ArrowRight aria-hidden="true" /></span>
				</div>
			</a>
		</section>
	);
}

/**
 * Show both books before the articles. Link the first to the complete
 * contents and the second to the existing book page and mailing list.
 * @param {{section: object}} props Writing collection and related links.
 * @returns {JSX.Element} Writing shelf and routes to the three collections.
 */
function Writing({ section }) {
	const links = [];
	for (const piece of section.items) {
		links.push(
			<li key={piece.href}>
				<a className="listing" href={vaultHref(piece.href)}>
					<span className="caption">{piece.kind}</span>
					<h2>{piece.title}</h2>
					<ArrowRight size={25} weight="light" aria-hidden="true" />
				</a>
			</li>,
		);
	}
	return (
		<div className="content library-index">
			<header className="shelf-heading">
				<h1>Writing</h1>
				<nav aria-label="Browse writing">
					<a href={vaultHref('#mantras')}>Mantras</a><a href={vaultHref('#articles')}>Articles</a><a href={vaultHref('#work-stream')}>Work stream</a>
				</nav>
			</header>
			<SectionNote slug="writing" />
			<Books />
			<h2 className="shelf-subhead"><a href={vaultHref('#articles')}>Articles <ArrowRight weight="light" aria-hidden="true" /></a></h2>
			<ArticleList />
			<h2 className="shelf-subhead">Elsewhere in the Vault</h2>
			<ul>{links}</ul>
		</div>
	);
}

/**
 * Format an existing mantra number without deriving it from its group position.
 * @param {number} number Source sequence number.
 * @returns {string} Two-digit number for the contents and chapter headings.
 */
function folio(number) {
	return String(number).padStart(2, '0');
}

/**
 * Make the five original groups browsable as parts of a single manuscript.
 * @returns {JSX.Element} Cover and contents in original editorial order.
 */
function Contents() {
	const parts = [];
	for (const [index, group] of mantraGroups.entries()) {
		const chapters = [];
		for (const piece of group.mantras) {
			chapters.push(
				<li key={piece.slug}>
					<a href={vaultHref('#mantras/' + piece.slug)}>
						<span className="folio">{folio(piece.number)}</span>{piece.title}
						<ArrowRight size={19} weight="light" aria-hidden="true" />
					</a>
				</li>,
			);
		}
		parts.push(
			<section key={group.slug} className="part">
				<div className="caption">Part {index + 1}</div>
				<h2>{group.title}</h2>
				<ol start={group.mantras[0].number}>{chapters}</ol>
			</section>,
		);
	}
	return (
		<article className="content contents-page">
			<a className="back" href={vaultHref('#writing')}><ArrowLeft size={16} aria-hidden="true" /> Writing</a>
			<div className="book-spread">
				<aside>
					<img className="jacket" alt={bookTitle + ' · An engineer’s perspective'} src={cover} />
					<a className="text-link" href={vaultHref('#mantras/' + mantras[0].slug)}>Start reading <ArrowRight aria-hidden="true" /></a>
				</aside>
				<div>
					<header>
						<div className="caption">{mantras.length} mantras · An engineer’s perspective</div>
						<h1>{bookTitle}</h1>
						<SectionNote slug="mantras" />
					</header>
					{parts}
				</div>
			</div>
		</article>
	);
}

/**
 * Link to the adjacent numbered piece across part boundaries.
 * @param {object | undefined} piece A neighbouring mantra if one exists.
 * @returns {string[] | undefined} Navigation label and target.
 */
function chapterLink(piece) {
	if (piece) return [folio(piece.number) + ' · ' + piece.title, '#mantras/' + piece.slug];
}

/**
 * Preserve the complete text, practical points, credits and original sources.
 * @param {{piece: object}} props A mantra from the main site.
 * @returns {JSX.Element} Single book-style reading page.
 */
function Mantra({ piece }) {
	const index = mantras.indexOf(piece);
	const paragraphs = [];
	const points = [];
	const links = [];
	const source = { type: 'mantra', slug: piece.slug };
	for (const [i, text] of piece.body.entries()) {
		paragraphs.push(
			<Passage key={i} source={{ ...source, field: 'body.' + i }} text={text} label={'Edit paragraph ' + (i + 1)}>
				<PassageText>{text}</PassageText>
			</Passage>,
		);
	}
	for (const [i, point] of (piece.points || []).entries()) {
		points.push(<li key={i}><Passage source={{ ...source, field: 'points.' + i }} text={point} label={'Edit point ' + (i + 1)}><PassageText as="span">{point}</PassageText></Passage></li>);
	}
	for (const link of piece.links || []) {
		const href = readerLink(link.href);
		const Icon = href.startsWith('#') ? ArrowRight : ArrowUpRight;
		links.push(<li key={href}><a href={vaultHref(href)}>{link.label} <Icon size={17} aria-hidden="true" /></a></li>);
	}
	return (
		<article className="reader chapter">
			<ReaderHeading back={[bookTitle, '#mantras']} title={piece.title} source={source}
				meta={'Mantra ' + folio(piece.number) + ' / ' + mantras.length + ' · ' + piece.groupTitle} />
			<div className="copy">
				{paragraphs}
				{points.length > 0 && <ul>{points}</ul>}
				{links.length > 0 && <ul className="sources">{links}</ul>}
			</div>
			<TurnPage previous={chapterLink(mantras[index - 1])} next={chapterLink(mantras[index + 1])} index={['All mantras', '#mantras']} />
		</article>
	);
}

/**
 * Route reading pages separately from the Vault’s short standalone stories.
 * @param {{section: object, item?: object, filters: URLSearchParams}} props Current reading route.
 * @returns {JSX.Element} Collection or selected record.
 */
export function ReadingRoom({ section, item, filters }) {
	switch (section.id) {
		case 'mantras':
			return item ? <Mantra piece={item.record} /> : <Contents />;
		case 'articles':
			return item ? <Article article={item.record} /> : (
				<section className="content library-index">
					<a className="back" href={vaultHref('#writing')}><ArrowLeft size={16} aria-hidden="true" /> Writing</a>
					<header className="shelf-heading"><h1>Articles</h1></header>
					<ArticleList />
				</section>
			);
		case 'work-stream':
			return <WorkStream note={item?.record} filters={filters} />;
		default:
			return <Writing section={section} />;
	}
}
