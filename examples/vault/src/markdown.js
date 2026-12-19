import MarkdownIt from 'markdown-it';
import { vaultHref } from './navigation.js';

/**
 * Translate internal public-site URLs to file-safe Vault routes. Mantra links
 * sometimes repeat the slug in a fragment on the original, expandable list.
 * @param {string} href Link from the source manuscript.
 * @returns {string} Vault fragment or unmodified external URL.
 */
export function readerLink(href) {
	const path = href.replace(/^https:\/\/(?:www\.)?steve-obrien\.com\//, '/');
	if (!/^\/(articles|projects|mantras|work-stream)(?:[/?#]|$)/.test(path)) return href;
	return '#' + path.slice(1).split('#')[0].replace(/\/$/, '');
}

// Both the reader and the inline preview use these rules. Raw HTML remains text.
export const markdown = new MarkdownIt({ html: false, linkify: true, typographer: true });
// Original letters keep the author’s punctuation, including straight apostrophes.
export const letterMarkdown = new MarkdownIt({ html: false, linkify: true });

/**
 * Keep local article and mantra links inside the Vault. Adjust the rendered
 * token only, leaving the original Markdown URL intact in the manuscript.
 * @param {object[]} tokens Inline tokens prepared by MarkdownIt.
 * @param {number} index Opening link position.
 * @param {object} options Renderer settings.
 * @param {object} env Per-document Markdown state.
 * @param {object} renderer Active Markdown renderer.
 * @returns {string} Escaped anchor opening tag.
 */
function openLink(tokens, index, options, env, renderer) {
	const link = tokens[index];
	const href = link.attrGet('href');
	const reference = readerLink(href);
	if (reference !== href) link.attrSet('href', vaultHref(reference));
	return renderer.renderToken(tokens, index, options);
}
markdown.renderer.rules.link_open = openLink;
letterMarkdown.renderer.rules.link_open = openLink;
