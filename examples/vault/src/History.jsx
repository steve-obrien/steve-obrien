import { ArrowUpRight } from '@phosphor-icons/react/dist/csr/ArrowUpRight';
import { CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';
import { SpotifyLogo } from '@phosphor-icons/react/dist/csr/SpotifyLogo';
import { SectionNote } from './Passage.jsx';

/**
 * Keep the complete track order available offline. Only explicit links open
 * Spotify, so browsing this page never loads a player or starts audio.
 * @param {{record: object}} props One official release with its ordered tracks.
 * @returns {JSX.Element} Cover, streaming link, track listing and Steve's note.
 */
function Release({ record }) {
	const tracks = [];
	for (const [title, duration, href] of record.tracks) {
		tracks.push(
			<li key={href}>
				<a href={href}>{title}<span>{duration}</span></a>
			</li>,
		);
	}
	return (
		<li className="record">
			<a className="record-link" href={record.href}>
				<img src={record.image} width="640" height="640" alt="" />
				<div>
					<span className="caption">{record.year} · {record.format}</span>
					<h3>{record.title}</h3>
					<span className="listen"><SpotifyLogo weight="fill" size={21} aria-hidden="true" /> Listen on Spotify</span>
				</div>
			</a>
			<details>
				<summary>{tracks.length} tracks<span className="sr-only"> on {record.title}</span> <CaretDown size={15} aria-hidden="true" /></summary>
				<ol>{tracks}</ol>
			</details>
			<SectionNote slug={'music/in-extremis/' + record.id} subject={record.title + ' note'} />
		</li>
	);
}

/**
 * Share one chronological discography between Music and the band archive.
 * @param {{records: object[]}} props Official EPs and albums in release order.
 * @returns {JSX.Element} A row of records that stacks on smaller screens.
 */
export function Discography({ records }) {
	const sleeves = [];
	for (const record of records) sleeves.push(<Release key={record.id} record={record} />);
	return (
		<section className="discography" aria-labelledby="releases">
			<h2 id="releases">Official releases</h2>
			<ul>{sleeves}</ul>
		</section>
	);
}

/**
 * Present the company record and linked work separately from the personal
 * account. Dates remain linked to the CV or the relevant Companies House entry.
 * @param {{company: object}} props Career milestones and selected projects.
 * @returns {JSX.Element} Sourced dates and project links.
 */
export function CompanyHistory({ company }) {
	const dates = [];
	const projects = [];
	for (const [date, title, href] of company.milestones) {
		dates.push(
			<li key={date}>
				<a href={href}>
					<span className="caption">{date}</span>
					<span>{title}</span>
					<ArrowUpRight size={20} weight="light" aria-hidden="true" />
				</a>
			</li>,
		);
	}
	for (const project of company.projects) {
		projects.push(
			<li key={project.href}>
				<a className="text-link" href={project.href}>{project.title} <ArrowUpRight size={18} aria-hidden="true" /></a>
			</li>,
		);
	}
	return (
		<div className="company-history">
			<h2>Timeline</h2>
			<ol>{dates}</ol>
			{projects.length > 0 && <>
				<h2>Selected work</h2>
				<ul>{projects}</ul>
			</>}
		</div>
	);
}
