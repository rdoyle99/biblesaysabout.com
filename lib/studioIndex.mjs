// Reader links prefill the studio. Only the clean studio belongs in search.
export function studioMetadata(params = {}) {
  return {
    alternates: { canonical: "https://www.biblesaysabout.com/create" },
    robots: { index: Object.keys(params).length === 0, follow: true },
  };
}
