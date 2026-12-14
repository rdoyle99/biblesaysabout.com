"use client";

import StorybookInviteCard from "@/components/studio/StorybookInviteCard";

export default function WallArtStudioCard({ verses = [], slug, returnPath, label = "this page" }) {
  return (
    <StorybookInviteCard
      verses={verses}
      slug={slug}
      returnPath={returnPath}
      label={label}
    />
  );
}
