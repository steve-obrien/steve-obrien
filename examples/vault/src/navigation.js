/**
 * A named HTML file can be downloaded or served from a subfolder. It must
 * keep all its links inside that one file. Only the website owns root paths.
 * @param {Location | URL} [address] Page being viewed, absent during static rendering.
 * @returns {boolean} Whether the server can handle direct Vault paths.
 */
export function usesPaths(address = globalThis.location) {
	// The Pages renderer runs without a browser. Its links must match the hydrated app.
	if (import.meta.env?.MODE === 'pages') return true;
	return (address?.protocol === 'https:' || address?.protocol === 'http:')
		&& !/\.html?$/i.test(address.pathname);
}

/**
 * Turn a portable Vault reference into a shareable website link. Keeping the
 * real destination on the anchor also supports copying and opening new tabs.
 * @param {string} href Vault reference or external address.
 * @param {Location | URL} [address] Location of the current document.
 * @returns {string} Browser-ready URL.
 */
export function vaultHref(href, address = globalThis.location) {
	if (!href.startsWith('#') || !usesPaths(address)) return href;
	return href === '#vault' ? '/' : '/' + href.slice(1);
}

/**
 * Change the current page without downloading the illustrated reader again.
 * Native fragment navigation handles local files. pushState needs a separate
 * notification because it does not emit a browser history event.
 * @param {string} href Internal link or work stream filter selection.
 */
export function navigateTo(href) {
	const target = vaultHref(href);
	if (target.startsWith('#')) {
		window.location.hash = target;
		return;
	}
	if (target === location.pathname + location.search + location.hash) return;
	// The local editor can undo a Back or Forward traversal without replacing
	// the page the author was trying to visit in their browser history.
	const state = import.meta.env.DEV ? { vaultIndex: (history.state?.vaultIndex ?? 0) + 1 } : null;
	window.history.pushState(state, '', target);
	window.dispatchEvent(new Event('vault:navigate'));
}
