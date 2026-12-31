import StudioFunnel from '@/components/studio/StudioFunnel';

import { studioMetadata } from '@/lib/studioIndex.mjs';

export async function generateMetadata({ searchParams }) {
  return {
    ...studioMetadata(await searchParams),
    title: 'Personalized 3D Kids Bible Movie & Blessing Song Studio',
    description:
      'Put your child or grandchild inside a faithful 3D animated Bible storybook film and custom vocal blessing song. Free 3D character portrait and movie poster preview in 25 seconds.',
  };
}

export default async function CreateStudioPage({ searchParams }) {
  const sp = (await searchParams) || {};
  const initialQuery = {
    story: typeof sp.story === 'string' ? sp.story : '',
    occ: typeof sp.occ === 'string' ? sp.occ : '',
    name: typeof sp.name === 'string' ? sp.name : '',
    step: typeof sp.step === 'string' ? sp.step : '',
    from: typeof sp.from === 'string' ? sp.from : '',
    verse: typeof sp.verse === 'string' ? sp.verse : '',
    resume: typeof sp.resume === 'string' ? sp.resume : '',
    k: typeof sp.k === 'string' ? sp.k : '',
    promo: typeof sp.promo === 'string' ? sp.promo : '',
    secondFrom: typeof sp.second === 'string' ? sp.second : '',
  };
  return <StudioFunnel initialQuery={initialQuery} />;
}
