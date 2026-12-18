import { vaultHref } from './navigation.js';
import { useState } from 'react';
import { markdown } from './markdown.js';
import { ArrowUpRight } from '@phosphor-icons/react/dist/csr/ArrowUpRight';
import { PlayCircle } from '@phosphor-icons/react/dist/csr/PlayCircle';
import { ReaderHeading, TurnPage } from './Reader.jsx';
import { PassageText, Passage } from './Passage.jsx';
import { formatWorkDate, getChildArticles, listedArticles } from './library.js';

const labels = {
	diagram: 'Mental model', prompt: 'Prompt', 'model-output': 'Model output',
	bash: 'Terminal', python: 'Python', text: 'Text',
};

/**
 * Keep the standalone file useful without an embed origin. The HTTP preview
 * loads a privacy-enhanced player only after the visitor asks to play it.
 * @param {{id: string, title: string}} props A validated YouTube ID and caption.
 * @returns {JSX.Element} A playable video or direct link to the same resource.
 */
function Video({ id, title }) {
	const [open, setOpen] = useState(false);
	const link = 'https://www.youtube.com/watch?v=' + id;
	return (
		<figure className="article-video">
			{open && <iframe src={'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1'}
				title={title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />}
			{!open && (import.meta.env.MODE === 'pages' || typeof window !== 'undefined' && window.location.protocol !== 'file:') &&
				<button type="button" onClick={play}><PlayCircle size={30} /> Play video</button>}
			<figcaption><a href={link}>{title} on YouTube <ArrowUpRight size={17} /></a></figcaption>
		</figure>
	);

	/** Start loading the external video on explicit user interaction. */
	function play() {
		setOpen(true);
	}
}

/**
 * Retain the original figure caption and link even when the third-party asset
 * is unavailable, as can happen when the saved file is read offline.
 * @param {{src: string, alt: string, caption: string}} props External figure metadata.
 * @returns {JSX.Element} Original image with a linked caption.
 */
function ExternalFigure({ src, alt, caption }) {
	const [missing, setMissing] = useState(false);

	/** Suppress the broken image icon without removing the source link. */
	function unavailable() {
		setMissing(true);
	}
	return (
		<figure className="external-figure">
			{!missing && <img loading="lazy" src={src} alt={alt} onError={unavailable} referrerPolicy="no-referrer" />}
			<figcaption><a href={src}>{caption} <ArrowUpRight size={16} /></a></figcaption>
		</figure>
	);
}

/**
 * Use the main site's Markdown options and keep HTML input disabled. Only
 * top-level blocks can become components, so examples inside fences stay code.
 * @param {{body: string, parent?: string}} props Complete Markdown and optional series slug.
 * @returns {JSX.Element} The full article broken at figures and technical examples.
 */
function Manuscript({ body, parent }) {
	const env = {};
	const tokens = markdown.parse(body, env);
	const parts = [];
	let start = 0;

	/**
	 * Render a complete run of ordinary Markdown tokens without interpreting
	 * any manuscript text as JSX or injecting unescaped directive attributes.
	 * @param {number} end First token of the following component.
	 */
	function flush(end) {
		if (end <= start) return;
		const html = markdown.renderer.render(tokens.slice(start, end), markdown.options, env);
		parts.push(<div key={start} dangerouslySetInnerHTML={{ __html: html }} />);
	}

	for (let i = 0; i < tokens.length; i++) {
		const token = tokens[i];
		if (token.level !== 0) continue;
		if (token.type === 'fence') {
			flush(i);
			parts.push(
				<figure key={i} className={'example ' + token.info}>
					<figcaption className="caption">{labels[token.info] || token.info || 'Code'}</figcaption>
					<pre tabIndex={0}><code>{token.content}</code></pre>
				</figure>,
			);
			start = i + 1;
			continue;
		}
		if (!['paragraph_open', 'heading_open'].includes(token.type)) continue;
		const text = tokens[i + 1].content;
		const video = text.match(/^::ArticleYouTube\{.*?id="([\w-]{11})".*?title="([^"]+)"\}$/);
		const figure = text.match(/^::: @figure !\[([^\]]*)\]\((https:\/\/[^)]+)\)\{([^}]+)\}\n:::$/);
		// Drop the old CMS marker and use the reader's next/previous controls
		// in place of the final duplicate course navigation paragraph.
		const marker = token.tag === 'h6' && /^sbb-itb-[\da-f]+$/.test(text);
		const lastLink = parent && i === tokens.length - 3 && /^\[(Next:|Return to the series overview)/.test(text);
		if (!video && !figure && !marker && !lastLink) continue;
		flush(i);
		if (video) parts.push(<Video key={i} id={video[1]} title={video[2]} />);
		if (figure) parts.push(<ExternalFigure key={i} src={figure[2]} alt={figure[1]} caption={figure[3]} />);
		i += 2;
		start = i + 1;
	}
	flush(tokens.length);
	return <>{parts}</>;
}

/**
 * Return a reading control for an adjacent article, when present.
 * @param {object | undefined} article Target article or lesson.
 * @returns {string[] | undefined} Title and offline route.
 */
function articleLink(article) {
	if (article) return [article.title, '#articles/' + article.slug];
}

/**
 * Let readers open any of the lessons from the overview or from mid-course.
 * @param {{lessons: object[], current: object}} props Ordered chapters and current page.
 * @returns {JSX.Element} Expandable contents with the current lesson marked.
 */
function CourseIndex({ lessons, current }) {
	const rows = [];
	for (const lesson of lessons) {
		rows.push(
			<li key={lesson.slug}>
				<a href={vaultHref('#articles/' + lesson.slug)} aria-current={current === lesson ? 'page' : undefined}>{lesson.title}</a>
			</li>,
		);
	}
	return (
		<details className="course-index">
			<summary>Course contents · {lessons.length} lessons</summary>
			<ul>{rows}</ul>
		</details>
	);
}

/**
 * Share the essay layout between top-level features and nested course lessons.
 * @param {{article: object}} props Published original from the site's article collection.
 * @returns {JSX.Element} Reading page with repository and series navigation.
 */
export function Article({ article }) {
	const lessons = getChildArticles(article.parent || article.slug);
	const series = article.parent ? lessons : listedArticles;
	const index = series.indexOf(article);
	const back = article.parent ? ['Course overview', '#articles/' + article.parent] : ['All articles', '#articles'];
	const next = !article.parent && lessons.length ? lessons[0] : series[index + 1];
	const repo = article.publication?.repositoryUrl;
	const body = article.body.replaceAll('\r\n', '\n');

	/** Use identical media, code and navigation rendering in preview and reading mode. */
	function renderBody(text) {
		return <Manuscript body={text} parent={article.parent} />;
	}

	return (
		<article className="reader essay">
			<ReaderHeading title={article.title} summary={article.description} back={back} source={{ type: 'article', slug: article.slug }}
				meta={<>{article.parent && 'Lesson ' + article.order + ' of ' + lessons.length + ' · '}
					<time dateTime={article.date}>{formatWorkDate(article.date)}</time> · {article.readingTime}</>}>
				{repo && <a className="text-link" href={repo}>Get the code <ArrowUpRight size={17} /></a>}
				{lessons.length > 0 && <CourseIndex lessons={lessons} current={article} />}
			</ReaderHeading>
			{article.publication?.videoId && <Video id={article.publication.videoId} title={article.title} />}
			<Passage label="Edit article" source={{ type: 'article', slug: article.slug, field: 'body' }} text={body}>
				<PassageText as="div" className="copy manuscript" renderPreview={renderBody}>
					{renderBody(body)}
				</PassageText>
			</Passage>
			<TurnPage previous={articleLink(series[index - 1])} next={articleLink(next)} index={back} />
		</article>
	);
}
