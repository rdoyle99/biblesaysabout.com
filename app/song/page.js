import SongFunnel from '@/components/studio/SongFunnel';

export const metadata = {
  title: 'Custom Bible Prayer & Blessing Song Studio (Free 30-Second Preview)',
  description:
    'Turn any Bible verse and a loved one’s name into a custom vocal prayer and blessing song. Hear a free 30-second audio preview before you unlock the full 3-minute keepsake song.',
  alternates: {
    canonical: 'https://www.biblesaysabout.com/song',
  },
};

export default async function CustomSongPage({ searchParams }) {
  const sp = (await searchParams) || {};
  const initialQuery = {
    name: typeof sp.name === 'string' ? sp.name : '',
    occ: typeof sp.occ === 'string' ? sp.occ : '',
    style: typeof sp.style === 'string' ? sp.style : '',
    verse: typeof sp.verse === 'string' ? sp.verse : '',
    from: typeof sp.from === 'string' ? sp.from : '',
    resume: typeof sp.resume === 'string' ? sp.resume : '',
    k: typeof sp.k === 'string' ? sp.k : '',
  };
  return <SongFunnel initialQuery={initialQuery} />;
}
