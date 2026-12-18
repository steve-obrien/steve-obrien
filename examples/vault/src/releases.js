import torrent from './images/torrent.jpg';
import killingTime from './images/killing-time.jpg';
import somewhereButHere from './images/somewhere-but-here.jpg';

// Steve's release links, with artwork, track order and running times from
// the public Spotify catalogue. Personal notes live in writing/sections.json.
export const releases = [
	{
		id: 'torrent', title: 'Torrent', format: 'EP', year: 2001, image: torrent,
		href: 'https://open.spotify.com/album/40WNjGNm1tlpE1HuBRERDM',
		tracks: [
			['Changing Tides', '4:30', 'https://open.spotify.com/track/6faoiReMwUINVtyZYJYp5h'],
			['Tribal', '4:54', 'https://open.spotify.com/track/63wFBwAypkeeBYENwAttjt'],
			['Teen Song', '3:28', 'https://open.spotify.com/track/77hlt8lX9lSgK0PbLqHGVP'],
			['Innocence', '5:27', 'https://open.spotify.com/track/1FNgIWMqdCQuZydTtAWhDL'],
			['What For', '3:05', 'https://open.spotify.com/track/20DMnCQM5WWOolbwMIpNoN'],
		],
	},
	{
		id: 'killing-time', title: 'Killing Time', format: 'EP', year: 2004, image: killingTime,
		href: 'https://open.spotify.com/album/7Ismc9FtxGBqeXh1wrqP1R',
		tracks: [
			['Hear Me When I Call', '4:40', 'https://open.spotify.com/track/3DA7UZEvvPC7D7nmJEr2RN'],
			['Wasting My Time', '3:22', 'https://open.spotify.com/track/3LaSpIGYgUzr1OITzMEyk2'],
			['Insane!', '3:35', 'https://open.spotify.com/track/1F2V4Cs9zgej3njgj1vaTR'],
			['That\'s What You Are', '4:34', 'https://open.spotify.com/track/5V53pGpxnfzo0xDd5tIoLK'],
			['You Got Me Good', '5:37', 'https://open.spotify.com/track/6gWuHSVquC2ActBAaI1FGe'],
			['That\'s What You Are (Alt. Lyrics)', '4:34', 'https://open.spotify.com/track/0e7ntSzjSGwCnqCfjHfIuU'],
		],
	},
	{
		id: 'somewhere-but-here', title: 'Somewhere but Here', format: 'Album', year: 2013, image: somewhereButHere,
		href: 'https://open.spotify.com/album/6xU31F6NtKoZ1CDe6JqZFP',
		tracks: [
			['Never Again', '4:42', 'https://open.spotify.com/track/6P7Aowqzh0uHH1NALtyc7X'],
			['Dirty Bird', '3:15', 'https://open.spotify.com/track/3jN6FLHSNTcfbIDCp67bNy'],
			['Girl I Like', '2:59', 'https://open.spotify.com/track/0cezTNoE6XdxOiHLup8zXE'],
			['Too Far', '4:27', 'https://open.spotify.com/track/5CwFr5wootiQUNtkLynwEx'],
			['Livin\' It Up', '3:29', 'https://open.spotify.com/track/7x5QnA5FW8tA8icNITnlW5'],
			['In Vain', '4:53', 'https://open.spotify.com/track/75epWUS7p5EiLeH9VbqGYG'],
			['Somewhere but Here', '3:28', 'https://open.spotify.com/track/54pV9DQP2WzKAB0plTlh9a'],
			['4 / 4 Time', '4:19', 'https://open.spotify.com/track/0JUNARktBKr0EKOshMVw1V'],
			['Strange Kiss', '3:51', 'https://open.spotify.com/track/7ED2z3Aqat99dueXylOeHB'],
			['Breathe Slow', '4:17', 'https://open.spotify.com/track/4tJmHnhf6BPCzGkjzPiS9f'],
			['Don\'t Blame Me', '4:40', 'https://open.spotify.com/track/7kHTJSbu1hIWep9XcLPvSu'],
			['Josephine', '2:55', 'https://open.spotify.com/track/4H5ulSBomN9otgknKKpBJR'],
			['Working', '3:18', 'https://open.spotify.com/track/0PlqIq7ovMGUDY6hlRTyk7'],
		],
	},
];
