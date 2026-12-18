import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { mailingList } from './archive.js';
import './styles.css';
import './reading.css';

const root = document.getElementById('root');
const app = <StrictMode><App /></StrictMode>;
// Only canonical, unfiltered requests match their pre-rendered document.
// Old bookmarks and work stream filters need the browser's full address.
if (import.meta.env.MODE === 'pages' && location.pathname === '/' && location.hash === '#follow') {
	location.replace(mailingList);
} else if (root.hasChildNodes() && !location.hash && !location.search) {
	hydrateRoot(root, app);
} else {
	createRoot(root).render(app);
}
