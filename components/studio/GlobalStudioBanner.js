'use client';

import { usePathname } from 'next/navigation';
import StorybookInviteCard from '@/components/studio/StorybookInviteCard';

const EXCLUDED_PREFIXES = [
  '/create',
  '/song',
  '/study',
  '/studio',
  '/club',
  '/thanks',
  '/order',
  '/watch',
  '/admin',
  '/privacy',
  '/terms',
  '/about',
];

export default function GlobalStudioBanner({ hiddenPaths = [] }) {
  const pathname = usePathname() || '/';
  if (hiddenPaths.includes(pathname)) return null;
  if (EXCLUDED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return null;
  }

  const slug = pathname === '/' ? 'home' : pathname.replace(/^\/+/, '');
  return (
    <section className="max-w-5xl mx-auto px-4 py-8 w-full">
      <StorybookInviteCard
        slug={slug}
        returnPath={pathname}
        label={slug.split('/').pop()?.replace(/-/g, ' ') || 'Scripture'}
      />
    </section>
  );
}
