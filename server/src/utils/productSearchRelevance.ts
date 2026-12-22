interface SearchCandidate {
  id: string;
  title: string;
  description: string;
  createdAt: Date;
}

const normalize = (value: string): string => value.trim().toLowerCase();

export const searchRelevanceScore = (
  product: Pick<SearchCandidate, "title" | "description">,
  search: string
): number => {
  const term = normalize(search);
  const title = normalize(product.title);
  const description = normalize(product.description);

  if (title === term) return 0;
  if (title.startsWith(term)) return 1;
  if (title.includes(term)) return 2;
  if (description.includes(term)) return 3;
  return 4;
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
