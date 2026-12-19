import { getChildArticles, listedArticles, mantraExcerpt, workEntries } from './library.js';
import { releases } from './releases.js';
import { AppWindow } from '@phosphor-icons/react/dist/csr/AppWindow';
import { Cloud } from '@phosphor-icons/react/dist/csr/Cloud';
import { Code } from '@phosphor-icons/react/dist/csr/Code';
import { GitBranch } from '@phosphor-icons/react/dist/csr/GitBranch';
import { ListChecks } from '@phosphor-icons/react/dist/csr/ListChecks';
import { ShieldCheck } from '@phosphor-icons/react/dist/csr/ShieldCheck';
import { StackSimple } from '@phosphor-icons/react/dist/csr/StackSimple';
import newIconMark from './images/newicon.svg';
import live from './images/live.jpg';
import band from './images/in-extremis.jpg';
import guitars from './images/guitars.jpg';
import drums from './images/drums.jpg';
import brains from './images/brains.webp';
import robotics from './images/robotics.webp';
import coding from './images/coding.webp';
import writing from './images/writing.webp';
import ai from './images/ai.webp';
import projects from './images/projects.webp';
import book from './images/book.webp';
import chalkboard from './images/chalkboard.jpg';
import portrait from './images/me.jpeg';
import db3 from './images/db3.svg';
import db3Wordmark from './images/db3-wordmark.svg';
import scout from './images/growthscout.svg';
import flex from './images/flex.png';
import db3Cover from './images/db3-cover.webp';
import db3Panorama from './images/db3-panorama.webp';
import scoutCover from './images/growthscout-cover.webp';
import flexCover from './images/flex-cover.webp';
import cloud from './images/cloud-overview.png';
import visibility from './images/ai-visibility.jpg';

export const site = 'https://steve-obrien.com';
export const mailingList = 'https://steve-98.kit.com/4b5ef441c9';
export const linkedin = 'https://www.linkedin.com/in/stevenaobrien/';
const published = new Map();
for (const article of listedArticles) published.set(article.slug, article);

/**
 * Use the manuscript's own title and description wherever an article appears.
 * Unpublished pieces drop out of the collections along with the article index.
 * @param {...string} slugs Selected article slugs in display order.
 * @returns {object[]} Links to the original articles, without an extra introduction.
 */
function articleLinks(...slugs) {
	const links = [];
	for (const slug of slugs) {
		const article = published.get(slug);
		if (!article) continue;
		const lessons = getChildArticles(slug);
		links.push({
			kind: lessons.length ? 'Course · ' + lessons.length + ' lessons' : 'Article',
			title: article.title, summary: article.description, href: '#articles/' + slug,
			sourceField: { type: 'article', slug, field: 'description' },
		});
	}
	return links;
}

const studio = {
	title: 'db3.ai', logo: db3, href: '#ai/db3',
	line: 'The vibe coding platform for grown-ups.',
	credit: 'Your infrastructure. Bring it or build it.',
	kind: 'Your AI software team',
};
const growthScout = {
	title: 'GrowthScout', logo: scout, href: 'https://growthscout.io/',
	line: 'A search engine marketing expert AI',
	credit: 'Built with db3.ai',
};
const flexDigital = {
	title: 'Flex Digital', logo: flex, href: 'https://flex-digital.net/',
	line: 'Digital marketing for construction and home improvement',
};
// The front page leads with the platform. The project index opens the
// GrowthScout story before linking out to the live product.
const platform = {
	...studio, id: 'db3', cover: db3Cover, panorama: db3Panorama,
	buildLine: 'Build, secure and scale your apps.',
	hostingLine: 'On our servers or yours.',
	signoffs: ['Vibe coding for grown-ups.', 'An AI infrastructure platform for builders.'],
};
const scoutProject = { ...growthScout, id: 'growthscout', cover: scoutCover };
const flexProject = { ...flexDigital, id: 'flex', cover: flexCover };
export const currentWork = [platform, scoutProject, flexProject];

const interview = {
	id: 'the-game-of-people',
	kind: 'Podcast · Conscious Leaders with Ruth Farenga · 19 March 2021',
	title: 'The game of people',
	excerpt: mantraExcerpt('get-advisors-but-beware-advice', 7),
	action: ['Listen to the episode · 35 min', 'https://consciousleaders.podbean.com/e/steve-o-brien-the-game-of-people/'],
	source: ['Apple Podcasts', 'https://podcasts.apple.com/gb/podcast/the-game-of-people-steve-obrien/id1498754252?i=1000513698106'],
	related: 'the-session-musician',
};
const podcastLink = { kind: 'Podcast · 2021', title: interview.title, href: '#about/' + interview.id };
const registry = 'https://find-and-update.company-information.service.gov.uk/company/05904359';
export const newIcon = {
	id: 'new-icon',
	title: 'Building and selling New Icon',
	noteSubject: 'New Icon story',
	kind: 'Founder, CEO & CTO · Bristol',
	alias: 'Newicon Ltd Linebreak',
	logo: newIconMark,
	// Keep dated records distinct from the personal story Steve can write inline.
	milestones: [
		['14 August 2006', 'Newicon Ltd incorporated', registry],
		['2009', 'Public launch in Bristol', site + '/cv'],
		['17 April 2025', 'Sale to Linebreak', registry + '/persons-with-significant-control'],
		['January 2026', 'End of CTO role', site + '/cv'],
	],
	projects: [],
	related: interview.id,
};
export const intelligence = {
	id: 'intelligence',
	kind: 'Book in progress',
	title: 'Human, Artificial and Future Intelligence',
	image: book,
	alt: 'Cover mock-up of Intelligence by Steve O’Brien',
	action: ['Follow the book', mailingList],
	related: 'defining-intelligence',
};
const bookLink = { kind: intelligence.kind, title: intelligence.title, href: '#brains/' + intelligence.id };
const context = 'how-we-escape-the-context-window';
const course = 'building-a-tiny-language-model-from-scratch';
const workspace = { image: cloud, alt: 'An application in db3 Cloud with its database and background jobs' };
const contact = { image: portrait, alt: 'Steve O’Brien' };

/**
 * Link the db3 project to the exact reflection and its editable source.
 * Keep the surrounding AI report in the work stream.
 * @returns {object | undefined} Personal annotation when still available.
 */
function cloudReflection() {
	for (const entry of workEntries) {
		if (entry.slug !== 'week-2026-10-26') continue;
		for (const [index, item] of entry.highlights.entries()) {
			if (item.comment?.date !== '2026-11-11') continue;
			return {
				comment: item.comment, href: '#work-stream/' + entry.slug,
				source: { type: 'work', slug: entry.slug, field: 'highlights.' + index + '.comment.quote' },
			};
		}
	}
}

/**
 * Give each cover a feature and a short index. The only prose on a card
 * comes from its linked manuscript. Media and projects can stand alone.
 */
export const collections = [
	{
		id: 'music',
		title: 'Music & Performance',
		cover: live,
		items: [
			{
				id: 'in-extremis',
				kind: 'Bristol · Vocals & rhythm guitar',
				title: 'In Extremis',
				label: 'Releases & photographs',
				releases,
				image: band,
				alt: 'In Extremis publicity artwork with the four band members',
				photos: [
					{ src: live, alt: 'In Extremis live under red and blue lights' },
					{ src: guitars, alt: 'Bass and lead guitar on stage in black and white' },
					{ src: drums, alt: 'Behind the drum kit at a gig' },
					{ src: band, alt: 'In Extremis publicity artwork' },
				],
				action: ['Original advert', 'https://www.bandmix.co.uk/inextremis/'],
				source: ['inexrock.com · 2006 archive', 'https://web.archive.org/web/20060622162041id_/http://www.inexrock.com:80/inex/bio/index.php'],
				related: 'the-session-musician',
			},
			mantraExcerpt('the-session-musician', -1),
			{ kind: 'Talk · 2022', title: 'Bristol Technology Festival', href: 'https://www.youtube.com/watch?v=LeiSDVHyBYs' },
			podcastLink,
		],
	},
	{
		id: 'brains',
		title: 'Brains',
		cover: brains,
		items: [
			{
				...mantraExcerpt('perception-is-reality'),
				featureImage: brains,
				alt: 'A brain on a blue anatomical print',
				label: 'Read the mantra',
			},
			intelligence,
			...articleLinks('defining-intelligence', context),
			mantraExcerpt('pick-up-the-phone', 1),
			podcastLink,
		],
	},
	{
		id: 'robotics',
		title: 'Robotics',
		cover: robotics,
		items: [
			{
				kind: 'Thousand Brains Project',
				title: 'Monty',
				featureImage: robotics,
				alt: 'A mechanical hand with visible joints and wire tendons',
				label: 'View on GitHub',
				href: 'https://github.com/thousandbrainsproject/tbp.monty',
			},
			{ kind: 'Research', title: 'Thousand Brains Project', href: 'https://thousandbrains.org/' },
			...articleLinks('defining-intelligence'),
			bookLink,
		],
	},
	{
		id: 'coding',
		title: 'Coding',
		cover: coding,
		items: [
			{
				...mantraExcerpt('build-rather-than-buy-core-skills'),
				featureImage: coding,
				alt: 'Green text on the screen of a vintage computer',
				label: 'Read the mantra',
			},
			...articleLinks(course, 'building-llms-from-scratch'),
			studio,
			{ kind: 'Design tools', title: 'DOM Studio', href: 'https://getdom.studio/' },
			{ kind: 'Band website', title: 'inexrock.com', href: '#music/in-extremis' },
		],
	},
	{
		id: 'writing',
		title: 'Writing',
		cover: writing,
		items: [podcastLink],
	},
	{
		id: 'ai',
		title: 'Artificial Intelligence',
		navTitle: 'AI',
		cover: ai,
		items: [
			{
				id: 'db3',
				kind: studio.kind,
				alias: ['db3 Studio', platform.buildLine, platform.hostingLine, ...platform.signoffs, studio.line, studio.credit].join(' '),
				roles: [
					{ title: 'AI Developer', slug: 'ai/db3/team/developer', icon: Code },
					{ title: 'AI Test Engineer', slug: 'ai/db3/team/test', icon: ListChecks },
					{ title: 'AI DevOps Engineer', slug: 'ai/db3/team/devops', icon: GitBranch },
					{ title: 'AI Security Engineer', slug: 'ai/db3/team/security', icon: ShieldCheck },
				],
				layers: [
					{ title: 'Your app', slug: 'ai/db3/app', icon: AppWindow },
					{ title: 'db3 Cloud', slug: 'ai/db3/cloud', icon: Cloud },
					{ title: 'db3 Framework', slug: 'ai/db3/framework', icon: StackSimple },
				],
				title: studio.title,
				logo: studio.logo,
				wordmark: db3Wordmark,
				label: 'View project',
				...workspace,
				noteSubject: 'db3 letter',
				letter: { title: 'What is Db3?', author: 'Steve O’Brien' },
				imageAfterText: true,
				reflection: cloudReflection(),
				action: ['Build your app with db3.ai', 'https://db3.ai/'],
				source: ['db3 Cloud · AI work notes', '#work-stream?project=db3.ai+Cloud'],
				related: 'test-engineer',
			},
			{
				id: 'growthscout',
				kind: growthScout.line + ' · ' + growthScout.credit,
				title: growthScout.title,
				logo: growthScout.logo,
				image: visibility,
				imageAfterText: true,
				noteSubject: 'GrowthScout description',
				alt: 'GrowthScout’s AI visibility report tracking mentions over time',
				action: ['Visit GrowthScout', growthScout.href],
				source: ['GrowthScout · AI work notes', '#work-stream?project=GrowthScout'],
				related: context,
			},
			{
				id: 'test-engineer',
				kind: 'Built with db3.ai',
				title: 'AI Test Engineer',
				logo: db3,
				action: ['Explore AI Test Engineer', 'https://db3.ai/tester-engineer'],
				related: 'growthscout',
			},
			...articleLinks(context, course),
			{ kind: 'Teaching experiment', title: 'Chalkboard', href: '#projects/chalkboard' },
		],
	},
	{
		id: 'projects',
		title: 'Projects',
		alias: 'Active projects Now Books',
		cover: projects,
		active: [{ ...scoutProject, href: '#ai/growthscout' }, platform, flexProject],
		items: [
			{
				id: 'chalkboard',
				kind: 'Teaching experiment',
				title: 'Chalkboard',
				label: 'View project',
				image: chalkboard,
				alt: 'The Chalkboard prototype working through 936 divided by 4',
				action: ['Chalkboard · AI work notes', '#work-stream?project=Chalkboard'],
				related: 'db3',
			},
			{ kind: 'Built with db3.ai', title: 'AI Test Engineer', logo: db3, href: '#ai/test-engineer' },
			{ kind: 'Past work', title: newIcon.title, logo: newIcon.logo, href: '#about/' + newIcon.id },
			...newIcon.projects,
		],
	},
];

export const pages = [
	{
		id: 'about',
		title: 'About me',
		items: [
			{ ...contact, kind: 'Bristol, UK', title: 'Steve O’Brien', href: site + '/cv', label: 'View CV' },
			newIcon,
			interview,
			{ kind: 'Music', title: 'In Extremis', href: '#music/in-extremis' },
			{ kind: 'Now', title: 'Active projects', href: '#projects' },
			{ kind: 'Contact', title: 'LinkedIn', href: linkedin },
		],
	},
	{
		id: 'work',
		title: 'Work with me',
		items: [
			{ ...contact, kind: 'Product & engineering', title: 'Get in touch', href: linkedin, label: 'Contact Steve on LinkedIn' },
			{ kind: 'Experience', title: 'CV', href: site + '/cv' },
			{ kind: 'Services', title: 'Software and AI development', href: site + '/ai-development' },
			{ kind: 'Current work', title: 'Active projects', href: '#projects' },
		],
	},
];
