import StudyQuizFunnel from '@/components/studio/StudyQuizFunnel';

export const metadata = {
  title: '30-Second Bible Reading Plan Quiz & 66-Book Printable Study Binder',
  description:
    'Answer 5 quick questions to build your custom Bible reading roadmap, matched Scripture promises, and printable 66-book Bible study binder.',
  alternates: {
    canonical: 'https://www.biblesaysabout.com/study',
  },
};

export default async function StudyQuizPage({ searchParams }) {
  const sp = (await searchParams) || {};
  const initialQuery = {
    goal: typeof sp.goal === 'string' ? sp.goal : '',
    from: typeof sp.from === 'string' ? sp.from : '',
    o: typeof sp.o === 'string' ? sp.o : '',
    k: typeof sp.k === 'string' ? sp.k : '',
    session_id: typeof sp.session_id === 'string' ? sp.session_id : '',
  };
  return <StudyQuizFunnel initialQuery={initialQuery} />;
}
