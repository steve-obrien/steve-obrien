import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { App, readRoute } from '../src/App.jsx';
import { collections, pages, site } from '../src/archive.js';
import { library } from '../src/library.js';

/**
 * Enumerate only public entries with their own pages. Items pointing at a
 * different shelf or another website are links, not additional publications.
 * @returns {Generator<string>} Root-relative, extensionless website paths.
 */
export function* paths() {
	yield '/';
	for (const section of [...collections, ...pages, ...library]) {
		yield '/' + section.id;
		for (const item of section.items) {
			if (item.id) yield '/' + section.id + '/' + item.id;
		}
	}
}

/**
 * Render a directly readable page and its sharing metadata from the same
 * record the browser selects. React escapes the author's text in both places.
 * @param {string} path Public URL path from the catalogue.
 * @returns {{head: string, body: string}} Metadata and hydratable page contents.
 */
export function render(path) {
	const address = new URL(path, site);
	const route = readRoute(address);
	const { item, section } = route;
	const title = (item || section).title + ' — Steve O’Brien';
	const description = item?.record?.metaDescription || item?.summary || section.intro || title;
	const image = new URL(item?.record?.imageUrl || item?.image || section.cover || '/avatar.jpg', site);
	const head = renderToStaticMarkup(<>
		<title>{title}</title>
		<meta name="description" content={description} />
		<link rel="canonical" href={address.href} />
		<meta property="og:site_name" content="Steve O’Brien" />
		<meta property="og:title" content={title} />
		<meta property="og:description" content={description} />
		<meta property="og:type" content={item && section.id === 'articles' ? 'article' : 'website'} />
		<meta property="og:url" content={address.href} />
		<meta property="og:image" content={image.href} />
		<meta name="twitter:card" content="summary" />
	</>);
	return { head, body: renderToString(<App initialRoute={route} />) };
}
