import { appendFileSync, copyFileSync, readFileSync } from 'node:fs';

// Keep the bundled fonts, library notices and offline copy together when the
// example is moved outside the source checkout. The preview serves the same file.
const root = new URL('../', import.meta.url);
const index = new URL('dist/client/index.html', root);
const packages = [
	'@fontsource-variable/newsreader', '@phosphor-icons/react', 'react', 'react-dom', 'scheduler',
	'markdown-it', 'entities', 'linkify-it', 'mdurl', 'punycode.js', 'uc.micro',
];
const licenceFiles = { 'punycode.js': 'LICENSE-MIT.txt', 'uc.micro': 'LICENSE.txt' };
const notices = [];

for (const name of packages) {
	const licence = new URL('node_modules/' + name + '/' + (licenceFiles[name] || 'LICENSE'), root);
	notices.push(name + '\n' + readFileSync(licence, 'utf8').trim());
}

appendFileSync(index, '\n<!--\n' + notices.join('\n\n').replaceAll('-->', '-- >') + '\n-->\n');
copyFileSync(index, new URL('Steve-OBrien-Vault.html', root));
