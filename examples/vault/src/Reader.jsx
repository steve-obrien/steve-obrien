import { vaultHref } from './navigation.js';
import { ArrowLeft } from '@phosphor-icons/react/dist/csr/ArrowLeft';
import { ArrowRight } from '@phosphor-icons/react/dist/csr/ArrowRight';
import { PassageText, Passage } from './Passage.jsx';

/**
 * Present the path, title and publication details in the same order for every
 * kind of long-form piece. Children can include a series index or project links.
 * @param {object} props Back link, title, date or topic, optional author and standfirst.
 * @returns {JSX.Element} Heading for a single reading page.
 */
export function ReaderHeading({ back, title, meta, byline, summary, source, children }) {
	return (
		<header className="reading-head">
			<a className="back" href={vaultHref(back[1])}><ArrowLeft size={16} aria-hidden="true" /> {back[0]}</a>
			<div className="caption">{meta}</div>
			{byline}
			<Passage source={{ ...source, field: 'title' }} text={title} label="Edit title"><PassageText as="h1">{title}</PassageText></Passage>
			{summary && <Passage source={{ ...source, field: source.type === 'article' ? 'description' : 'summary' }}
				text={summary} label="Edit summary"><PassageText>{summary}</PassageText></Passage>}
			{children}
		</header>
	);
}

/**
 * Provide paired links at the end of a lesson, mantra or diary entry.
 * @param {object} props Optional [label, address] pairs, shared credit and a collective index.
 * @returns {JSX.Element} Reading controls in order, omitting missing neighbours.
 */
export function TurnPage({ previous, next, index, byline }) {
	return (
		<nav className="turn-page" aria-label="Continue reading">
			{previous && <a href={vaultHref(previous[1])}><span className="caption"><ArrowLeft size={16} /> Previous</span>{byline}{previous[0]}</a>}
			{next && <a className="next-page" href={vaultHref(next[1])}><span className="caption">Next <ArrowRight size={16} /></span>{byline}{next[0]}</a>}
			<a className="text-link" href={vaultHref(index[1])}>{index[0]}</a>
		</nav>
	);
}
