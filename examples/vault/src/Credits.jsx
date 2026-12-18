import { vaultHref } from './navigation.js';
import { PassageText } from './Passage.jsx';
import { Robot } from '@phosphor-icons/react/dist/csr/Robot';
import { formatWorkDate, workCredit } from './library.js';

/**
 * Identify the author in words as well as visually. Compact credits are for
 * linked previews that have less room than the full report.
 * @param {{compact?: boolean}} props Whether to show the short author name.
 * @returns {JSX.Element} A visible credit that does not rely on the icon.
 */
export function AiByline({ compact = false }) {
	return (
		<span className={compact ? 'ai-byline compact' : 'ai-byline'}>
			<Robot size={compact ? 20 : 26} weight="duotone" aria-hidden="true" />
			{compact ? 'Steve’s AI' : workCredit}
		</span>
	);
}

/**
 * Keep the personal annotation distinct from the automated report even when
 * it is quoted on a project page. The text is read verbatim from the note.
 * @param {{comment: {quote: string, date: string}, href?: string}} props Source annotation and optional link to the report.
 * @returns {JSX.Element} The dated credit and original words.
 */
export function Reflection({ comment, href }) {
	const credit = <>Steve · Later reflection, <time dateTime={comment.date}>{formatWorkDate(comment.date)}</time></>;
	return (
		<figure className="reflection">
			<figcaption>{href ? <a href={vaultHref(href)}>{credit}</a> : credit}</figcaption>
			<PassageText as="blockquote">{comment.quote}</PassageText>
		</figure>
	);
}
