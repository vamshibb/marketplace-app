interface SearchCandidate {
  id: string;
  title: string;
  description: string;
  createdAt: Date;
}

const normalize = (value: string): string => value.trim().toLowerCase();

export const tokenizeProductSearch = (search: string): string[] =>
  normalize(search).split(/\s+/).filter(Boolean);

export const searchRelevanceScore = (
  product: Pick<SearchCandidate, "title" | "description">,
  search: string
): number => {
  const tokens = tokenizeProductSearch(search);
  const phrase = tokens.join(" ");
  const title = normalize(product.title);
  const description = normalize(product.description);

  if (title === phrase) return 0;
  if (title.startsWith(phrase)) return 1;
  if (title.includes(phrase)) return 2;
  if (tokens.every(token => title.includes(token))) return 3;
  if (tokens.some(token => title.includes(token)) &&
      tokens.every(token => title.includes(token) || description.includes(token))) return 4;
  if (tokens.every(token => description.includes(token))) return 5;
  return 6;
};

export const rankProductsBySearchRelevance = <T extends SearchCandidate>(
  products: readonly T[],
  search: string
): T[] => [...products].sort((a, b) => {
  const scoreDifference = searchRelevanceScore(a, search) - searchRelevanceScore(b, search);
  if (scoreDifference !== 0) return scoreDifference;
  const dateDifference = b.createdAt.getTime() - a.createdAt.getTime();
  if (dateDifference !== 0) return dateDifference;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
});
