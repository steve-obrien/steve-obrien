import { ViteSSG } from 'vite-ssg';
import App from './App.vue';
import SteveLayout from './pages/SteveLayout.vue';
import './style.css';
import { routes } from './routes';

const siteName = "Steve O'Brien";

const updateMetaTag = (selector, attributes) => {
	let tag = document.head.querySelector(selector);
	if (!tag) {
		tag = document.createElement('meta');
		document.head.appendChild(tag);
	}

	for (const [key, value] of Object.entries(attributes)) {
		tag.setAttribute(key, value);
	}
};

const removeMetaTag = (selector) => {
	document.head.querySelector(selector)?.remove();
};

/**
 * Updates the browser document metadata for the active route.
 *
 * Routes may opt out of the default site-name suffix by setting
 * `meta.titleIsAbsolute` when their title already contains the full value.
 *
 * @param {import('vue-router').RouteLocationNormalizedLoaded} route Active route.
 * @returns {void}
 */
const updateDocumentHead = (route) => {
	const routeTitle = route.meta?.title || '';
	const title = route.meta?.titleIsAbsolute
		? routeTitle
		: routeTitle
			? `${routeTitle} | ${siteName}`
			: siteName;
	const description = route.meta?.description || '';
	const keywords = route.meta?.keywords || '';

	document.title = title;

	if (description) {
		updateMetaTag('meta[name="description"]', {
			name: 'description',
			content: description,
		});
	} else {
		removeMetaTag('meta[name="description"]');
	}

	if (keywords) {
		updateMetaTag('meta[name="keywords"]', {
			name: 'keywords',
			content: keywords,
		});
	} else {
		removeMetaTag('meta[name="keywords"]');
	}
};

/**
 * Leave the Vue reader when a visitor follows a link back to a Vault page.
 * The initial request and links between legacy pages still use Vue Router.
 * @param {import('vue-router').RouteLocationNormalized} to Requested URL.
 * @param {import('vue-router').RouteLocationNormalized} from Current Vue route.
 * @returns {boolean} Whether Vue should perform this navigation.
 */
function openVault(to, from) {
	if (!from.matched.length || !/^\/(?:$|(?:articles|projects|work-stream|mantras)(?:\/|$))/.test(to.path)) return true;
	window.location.assign(to.fullPath);
	return false;
}

export const createApp = ViteSSG(
	App,
	{
		routes,
		/**
		 * Restore saved positions and anchor mantra detail routes to their expanded entry.
		 *
		 * @param {import('vue-router').RouteLocationNormalized} to Destination route.
		 * @param {import('vue-router').RouteLocationNormalized} from Previous route.
		 * @param {import('vue-router')._ScrollPositionNormalized | null} savedPosition Browser history position.
		 * @returns {import('vue-router').RouterScrollBehaviorReturn} Requested scroll position.
		 */
		scrollBehavior(to, from, savedPosition) {
			if (savedPosition) return savedPosition;
			if (to.hash) return { el: to.hash, top: 24, behavior: 'smooth' };
			return { top: 0 };
		},
	},
	({ app, router, isClient }) => {
		app.component('SteveLayout', SteveLayout);

		if (!isClient) {
			return;
		}

		if (import.meta.env.PROD) router.beforeEach(openVault);
		router.afterEach((to) => updateDocumentHead(to));
	},
);
