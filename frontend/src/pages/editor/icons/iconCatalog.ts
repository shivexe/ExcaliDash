export type IconSet = { id: string; label: string };
export type IconEntry = {
  set: string;
  name: string;
  label: string;
  monochrome: boolean;
};
export type IconCatalog = { sets: IconSet[]; icons: IconEntry[] };

export const ALL_SETS = "all";
const CATALOG_URL = "/icons/index.json";

type RawCatalog = {
  sets: IconSet[];
  icons: [string, string, string, 0 | 1][];
};

let catalogRequest: Promise<IconCatalog> | null = null;

export const loadIconCatalog = (): Promise<IconCatalog> => {
  catalogRequest ??= fetch(CATALOG_URL)
    .then((response) => {
      if (!response.ok)
        throw new Error(`Icon catalog answered ${response.status}`);
      return response.json() as Promise<RawCatalog>;
    })
    .then((raw) => ({
      sets: raw.sets,
      icons: raw.icons.map(([set, name, label, monochrome]) => ({
        set,
        name,
        label,
        monochrome: monochrome === 1,
      })),
    }))
    .catch((error: unknown) => {
      catalogRequest = null;
      throw error;
    });
  return catalogRequest;
};

export const iconUrl = (icon: IconEntry): string =>
  `/icons/${encodeURIComponent(icon.set)}/${encodeURIComponent(icon.name)}.svg`;

const matchRank = (icon: IconEntry, terms: string[]): number => {
  const label = icon.label.toLowerCase();
  const name = icon.name.toLowerCase();
  if (!terms.every((term) => label.includes(term) || name.includes(term)))
    return -1;
  const query = terms.join(" ");
  if (label === query || name === query) return 0;
  if (label.startsWith(query) || name.startsWith(query)) return 1;
  return 2;
};

export const searchIcons = (
  icons: readonly IconEntry[],
  query: string,
  setId: string,
  limit: number,
): IconEntry[] => {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const inSet =
    setId === ALL_SETS ? icons : icons.filter((icon) => icon.set === setId);
  if (terms.length === 0) return inSet.slice(0, limit);
  return inSet
    .map((icon) => ({ icon, rank: matchRank(icon, terms) }))
    .filter(({ rank }) => rank >= 0)
    .sort(
      (a, b) => a.rank - b.rank || a.icon.label.length - b.icon.label.length,
    )
    .slice(0, limit)
    .map(({ icon }) => icon);
};
