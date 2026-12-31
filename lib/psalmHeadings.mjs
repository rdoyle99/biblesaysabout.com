// These are heading matches, not a claim that the person wrote the psalm.
// Keep both groups on Psalm 88 and distinguish anonymous titles from absent ones.
export function psalmEntry(data, number, total) {
  if (!Number.isInteger(number) || number < 1 || number > total) return null;
  const heading = data.headings[number] || null;
  const groups = data.byName.filter(group => group.list.includes(number)).map(group => group.who);
  return { number, heading, groups };
}
