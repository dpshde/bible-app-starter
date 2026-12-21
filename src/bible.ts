/** Free, zero-API-key Bible text (HelloAO) + Open `.leaf` Library shard loaders. */

export interface VerseItem {
  readonly number: number;
  readonly text: string;
  readonly heading?: string;
}

export interface ChapterData {
  readonly book: string;
  readonly bookName: string;
  readonly chapter: number;
  readonly verses: readonly VerseItem[];
}

export type LayerId = "none" | "tsk" | "matthew-henry" | "john-calvin" | "john-wesley" | "catena";

const LAYER_PATHS: Record<Exclude<LayerId, "none">, (book: string) => string> = {
  tsk: (b) => `tsk/${b}.leaf`,
  "matthew-henry": (b) => `ccel/matthew-henry/${b}.leaf`,
  "john-calvin": (b) => `helloao/john-calvin/${b}.leaf`,
  "john-wesley": (b) => `ccel/john-wesley/${b}.leaf`,
  catena: (b) => `helloao/catena/${b}.leaf`,
};

const chapterCache = new Map<string, ChapterData>();
const layerCache = new Map<string, string | null>();

function flattenVerseContent(parts: readonly unknown[]): string {
  const out: string[] = [];
  for (const part of parts) {
    if (typeof part === "string") {
      out.push(part);
    } else if (part && typeof part === "object" && "text" in part && typeof (part as { text: unknown }).text === "string") {
      out.push((part as { text: string }).text);
    }
  }
  return out.join(" ").replace(/\s+([,.;:!?])/g, "$1").replace(/\s+/g, " ").trim();
}

export async function fetchChapter(translation: string, book: string, chapter: number): Promise<ChapterData> {
  const key = `${translation}:${book}.${chapter}`;
  const cached = chapterCache.get(key);
  if (cached) return cached;

  const res = await fetch(`https://bible.helloao.org/api/${translation}/${book}/${chapter}.json`);
  if (!res.ok) throw new Error(`Could not load ${book} ${chapter} (${translation})`);
  const json = (await res.json()) as {
    book: { id: string; name: string };
    chapter: { number: number; content: Array<{ type: string; number?: number; content?: unknown[] }> };
  };

  let pendingHeading: string | undefined;
  const verses: VerseItem[] = [];
  for (const item of json.chapter.content) {
    if (item.type === "heading" && item.content) {
      pendingHeading = flattenVerseContent(item.content);
    } else if (item.type === "verse" && typeof item.number === "number" && item.content) {
      verses.push({ number: item.number, text: flattenVerseContent(item.content), heading: pendingHeading });
      pendingHeading = undefined;
    }
  }

  const data: ChapterData = { book, bookName: json.book.name, chapter, verses };
  chapterCache.set(key, data);
  return data;
}

export async function fetchLibraryLayer(layer: LayerId, book: string): Promise<string | null> {
  if (layer === "none") return null;
  const rel = LAYER_PATHS[layer](book);
  if (layerCache.has(rel)) return layerCache.get(rel) ?? null;

  const res = await fetch(`https://interleaf.bible/library/${rel}`);
  if (!res.ok) {
    layerCache.set(rel, null);
    return null;
  }
  const text = await res.text();
  layerCache.set(rel, text);
  return text;
}
