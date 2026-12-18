// Read the public records in place. The Vue site remains the single editorial source.
import { articles, listedArticles, getChildArticles } from '../../../src/pages/articles/articles.js';
import { findMantra, mantras, mantraGroups } from '../../../src/pages/mantras/mantras.js';
import { workEntries, formatWorkDate, workStreamDescription } from '../../../src/pages/work-stream/entries.js';
import cover from './images/teams.webp';
import typewriter from './images/writing.webp';

export { articles, listedArticles, getChildArticles, mantras, mantraGroups, workEntries, formatWorkDate, workStreamDescription, cover };
export const bookTitle = 'Building teams & companies';
export const workCredit = 'Written by Steve’s AI';
export const workSection = { id: 'work-stream', title: 'Work stream', intro: workStreamDescription, items: [] };
const articleSection = { id: 'articles', title: 'Articles', image: typewriter, items: [] };
const mantraSection = { id: 'mantras', title: 'Mantras', alias: bookTitle + ' An engineer’s perspective', image: cover, items: [] };
export const library = [mantraSection, articleSection, workSection];

const projectNames = new Set();
for (const entry of workEntries) {
	for (const project of entry.projects) projectNames.add(project);
}
export const projects = Array.from(projectNames).sort();

/**
 * Pair a verbatim paragraph with its chapter so excerpts stay attached to
 * their original context when the source manuscript changes.
 * @param {string} slug Stable mantra identifier from the main site.
 * @param {number} [paragraph] Zero-based paragraph position, counted from the end if negative.
 * @returns {object} Linked excerpt with the canonical source location.
 */
export function mantraExcerpt(slug, paragraph = 0) {
	const piece = findMantra(slug);
	const summary = piece?.body.at(paragraph);
	if (!summary) throw new Error('Missing mantra excerpt: ' + slug + ' / ' + paragraph);
	return {
		kind: 'Mantra № ' + piece.number, title: piece.title,
		summary, href: '#mantras/' + piece.slug,
		sourceField: { type: 'mantra', slug, field: 'body.' + (paragraph < 0 ? piece.body.length + paragraph : paragraph) },
	};
}

export { readerLink } from './markdown.js';

/**
 * Assemble human-readable diary text for search without indexing image data.
 * @param {object} entry A public daily note or weekly review.
 * @returns {string[]} Body, diagram and attributed reflection text.
 */
export function workText(entry) {
	const text = [...entry.paragraphs];
	const diagram = entry.diagram;
	if (diagram) {
		text.push(diagram.label, diagram.title, diagram.intro);
		for (const step of diagram.steps) text.push(step.label, step.title, step.detail);
		text.push(diagram.result, diagram.caption);
	}
	for (const item of entry.highlights || []) {
		text.push(item.title, item.detail);
		if (item.comment) text.push(item.comment.quote);
		for (const shot of item.screenshots || []) text.push(shot.caption, shot.alt);
	}
	return text.concat(entry.closingParagraphs || []);
}

/**
 * Label a note using the calendar day or the whole period covered by a review.
 * @param {object} entry Source work stream record.
 * @returns {string} Display date, including the year.
 */
export function workDate(entry) {
	return entry.period || formatWorkDate(entry.date);
}

/**
 * Distinguish the two work stream formats and any provisional records.
 * @param {object} entry Source work stream record.
 * @returns {string} Public format label.
 */
export function workKind(entry) {
	return (entry.kind === 'weekly' ? 'Weekly review' : 'Daily note') + (entry.ongoing ? ' · In progress' : '');
}

for (const article of articles) {
	articleSection.items.push({
		id: article.slug, title: article.title, record: article,
		kind: article.parent ? 'Course · Lesson ' + article.order : article.readingTime,
		summary: article.description, body: [article.body, article.tags.join(' '), article.date],
	});
}
for (const mantra of mantras) {
	mantraSection.items.push({
		id: mantra.slug, title: mantra.title, record: mantra,
		kind: '№ ' + mantra.number + ' · ' + mantra.groupTitle,
		alias: 'Mantra ' + mantra.number, body: [...mantra.body, ...(mantra.points || [])],
		folio: String(mantra.number).padStart(2, '0'),
	});
}
for (const entry of workEntries) {
	workSection.items.push({
		id: entry.slug, title: entry.title, record: entry,
		kind: workKind(entry) + ' · ' + workDate(entry),
		summary: entry.summary, body: [...entry.projects, ...(entry.technicalTags || []), entry.slug, ...workText(entry)],
	});
}
