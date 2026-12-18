/** Shared publication metadata used by the website and the generated RSS feed. */
export const publicationTitle = 'AI development, in practice';
export const publicationDescription = 'Practical writing by Steve O’Brien on AI APIs, security, code development and agentic techniques, with guides and working examples.';
export const publicationFeedPath = '/news.xml';

export const publicationTopics = Object.freeze([
	{ id: 'ai-apis', label: 'AI APIs', description: 'Models, structured outputs and useful integrations.' },
	{ id: 'ai-security', label: 'AI security', description: 'Scanning, detection and the boundaries AI systems need.' },
	{ id: 'ai-code-development', label: 'AI code development', description: 'Working examples, coding tools and app-building harnesses.' },
	{ id: 'agentic-techniques', label: 'Agentic techniques', description: 'Tools, context, memory and workflows that take action.' },
]);

export const publicationFormats = Object.freeze({
	build: 'Build',
	guide: 'Guide',
	analysis: 'Analysis',
	briefing: 'Briefing',
});

/**
 * Resolve a supported topic without accepting arbitrary query or content values.
 * @param {unknown} id Candidate topic identifier.
 * @returns {{ id: string, label: string, description: string } | null} Matching topic.
 */
export function getPublicationTopic(id) {
	for (const topic of publicationTopics) {
		if (topic.id === id) return topic;
	}
	return null;
}

/**
 * Normalize opt-in article metadata and validate optional external resources.
 * Unrecognized topics exclude the article from the publication. A repository
 * must be an HTTPS GitHub repository URL; a video must use a YouTube video identifier.
 * @param {Record<string, unknown>} meta Parsed article frontmatter.
 * @returns {{ topic: string, format: string, repositoryUrl: string, videoId: string } | null} Publication fields.
 */
export function getPublicationMetadata(meta) {
	if (meta.publication !== true && meta.publication !== 'true') return null;
	const topic = getPublicationTopic(meta.publicationTopic);
	if (!topic) return null;
	let repositoryUrl = '';
	if (typeof meta.repositoryUrl === 'string') {
		try {
			const candidate = new URL(meta.repositoryUrl);
			if (candidate.protocol === 'https:' && candidate.hostname === 'github.com'
				&& !candidate.username && !candidate.password && !candidate.port
				&& /^\/[\w.-]+\/[\w.-]+\/?$/.test(candidate.pathname)) {
				repositoryUrl = candidate.origin + candidate.pathname;
			}
		} catch {
			// Invalid optional resources never become clickable links.
		}
	}
	return {
		topic: topic.id,
		format: Object.hasOwn(publicationFormats, meta.publicationFormat) ? meta.publicationFormat : 'guide',
		repositoryUrl,
		videoId: typeof meta.videoId === 'string' && /^[\w-]{11}$/.test(meta.videoId) ? meta.videoId : '',
	};
}

/**
 * Check an ISO calendar date without allowing JavaScript to roll invalid days forward.
 * @param {unknown} value Candidate YYYY-MM-DD date.
 * @returns {boolean} Whether this is a valid, explicit publication date.
 */
export function isPublicationDate(value) {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Select explicitly published, listed, top-level pieces for both the UI and RSS.
 * Drafts and series chapters remain outside the publication even when opted in.
 * @param {object[]} articles Normalized article records.
 * @returns {object[]} A new array ordered by publication date, newest first.
 */
export function selectPublicationArticles(articles) {
	const selected = [];
	for (const article of articles) {
		if (article.status !== 'published' || article.listed === false || article.parent) continue;
		if (!article.publication || !getPublicationTopic(article.publication.topic)) continue;
		if (!isPublicationDate(article.date)) continue;
		selected.push(article);
	}
	return selected.sort(comparePublicationArticles);
}

/**
 * Order publication pieces consistently when multiple articles share a date.
 * @param {object} left First article.
 * @param {object} right Second article.
 * @returns {number} Standard array-sort comparison.
 */
function comparePublicationArticles(left, right) {
	return right.date.localeCompare(left.date) || left.title.localeCompare(right.title);
}

/**
 * Search published titles, descriptions and tags within an optional topic.
 * @param {object[]} articles Publication records selected for display.
 * @param {{ topic?: string, query?: string }} options Current filter values.
 * @returns {object[]} Matching articles in their existing order.
 */
export function filterPublicationArticles(articles, { topic = '', query = '' } = {}) {
	const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	const matches = [];
	for (const article of articles) {
		if (topic && article.publication.topic !== topic) continue;
		const text = `${article.title} ${article.description} ${(article.tags || []).join(' ')}`.toLowerCase();
		let includesWords = true;
		for (const word of words) {
			if (!text.includes(word)) includesWords = false;
		}
		if (includesWords) matches.push(article);
	}
	return matches;
}
