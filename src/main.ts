import { loadInterleaf, type Artifact, type InterleafEngine, type MarkStyle } from "interleaf";
import wasmUrl from "interleaf/wasm?url";
import { fetchChapter, fetchLibraryLayer, type LayerId } from "./bible";

const STORAGE_KEY = "bible-app-starter.leaf";
const STARTER_LEAF = `title "My Bible Study"
v11n eng
by human:reader

@ROM.8.1
  mark gold
  note: #assurance
    Forensic acquittal shifts Paul from ch. 7's struggle into union with Christ.

@ROM.8.28
  mark blue
  xref -> GEN.50.20 [rel parallel]
`;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

let leaf: InterleafEngine;
let book = "ROM";
let chapter = 8;
let translation = "BSB";
let activeLayer: LayerId = "none";
let selectedRef: string | null = "ROM.8.1";
let source = localStorage.getItem(STORAGE_KEY) ?? STARTER_LEAF;
let layerArtifacts: readonly Artifact[] = [];

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function saveSource(next: string, format = true): void {
  source = format ? leaf.format(next) : next;
  localStorage.setItem(STORAGE_KEY, source);
  const rawEl = $<HTMLTextAreaElement>("raw-leaf");
  if (rawEl.value !== source) rawEl.value = source;
}

function formatAuthor(by: string): string {
  return by.startsWith("human:") ? by.slice(6) : by.startsWith("source:") ? by.slice(7) : by;
}

async function renderChapter(): Promise<void> {
  const statusEl = $("status-note");
  statusEl.textContent = "Loading…";

  const [chData, layerRaw] = await Promise.all([
    fetchChapter(translation, book, chapter),
    fetchLibraryLayer(activeLayer, book),
  ]);

  layerArtifacts = layerRaw ? leaf.parse(layerRaw).artifacts : [];
  $("chapter-title").textContent = `${chData.bookName} ${chData.chapter}`;
  $<HTMLInputElement>("ref-input").value = `${chData.bookName} ${chData.chapter}`;
  statusEl.textContent = activeLayer !== "none" && !layerRaw ? "Book not in selected commentary" : "";

  const doc = leaf.parse(source);
  const chScope = `${book}.${chapter}`;
  const markByVerse = new Map<string, MarkStyle>();
  const noteCount = new Map<string, number>();

  for (const a of doc.artifacts) {
    if (a.kind === "mark" && leaf.refInScope(a.ref, chScope)) {
      for (const v of leaf.expandRef(a.ref)) markByVerse.set(v, a.style);
    } else if (a.kind === "note" && leaf.refInScope(a.ref, chScope)) {
      for (const v of leaf.expandRef(a.ref)) noteCount.set(v, (noteCount.get(v) ?? 0) + 1);
    }
  }

  const versesEl = $("verses");
  versesEl.innerHTML = chData.verses
    .map((v) => {
      const ref = `${book}.${chapter}.${v.number}`;
      const hl = markByVerse.get(ref);
      const count = noteCount.get(ref) ?? 0;
      const active = selectedRef === ref ? " is-selected" : "";
      const heading = v.heading ? `<h2 class="pericope">${escapeHtml(v.heading)}</h2>` : "";
      const badge = count > 0 ? `<span class="verse-badge">${count}</span>` : "";
      return `${heading}<p class="verse${active}${hl ? ` hl-${hl}` : ""}" data-ref="${ref}"><sup class="vnum">${v.number}</sup>${escapeHtml(v.text)}${badge}</p>`;
    })
    .join("");

  renderStudyMargin(doc.artifacts, doc.diagnostics.length);
}

function renderStudyMargin(userArtifacts: readonly Artifact[], diagCount: number): void {
  const scope = selectedRef ?? `${book}.${chapter}`;
  const composer = $("composer");
  composer.hidden = !selectedRef;
  if (selectedRef) $("composer-ref").textContent = leaf.humanRefLabel(selectedRef);

  const personal = userArtifacts.filter((a) => {
    const r = a.kind === "xref" ? a.from : a.ref;
    return leaf.refInScope(r, scope) || leaf.refInScope(scope, r);
  });
  const overlay = layerArtifacts.filter((a) => {
    const r = a.kind === "xref" ? a.from : a.ref;
    return leaf.refInScope(r, scope) || leaf.refInScope(scope, r);
  });

  const renderArtifact = (a: Artifact, external: boolean): string => {
    const label = leaf.humanRefLabel(a.kind === "xref" ? a.from : a.ref);
    const author = formatAuthor(a.blame.by);
    const aiPill = a.blame.status === "proposed" ? `<span class="pill-ai">${escapeHtml(a.blame.by)} · proposed</span>` : "";
    if (a.kind === "xref") {
      return `<div class="card${external ? " external" : ""}">
        <div class="card-meta"><span>${escapeHtml(label)}</span><span>${escapeHtml(author)}</span></div>
        <button type="button" class="ref-chip" data-jump="${escapeHtml(a.to)}">${a.bidirectional ? "↔" : "→"} ${escapeHtml(leaf.humanRefLabel(a.to))}</button>
      </div>`;
    }
    if (a.kind === "note") {
      const body = escapeHtml(a.text).replace(/\[\[([1-4A-Z]{3}(?:\.\d+(?:\.\d+(?:-\d+(?:\.\d+)?)?)?)?)\]\]/g, (_, r: string) =>
        `<button type="button" class="inline-ref" data-jump="${r}">${escapeHtml(leaf.humanRefLabel(r))}</button>`,
      );
      return `<div class="card${external ? " external" : ""}">
        <div class="card-meta"><span>${escapeHtml(label)}</span><span>${escapeHtml(author)} ${aiPill}</span></div>
        <div class="note-body">${body}</div>
      </div>`;
    }
    return "";
  };

  const parts = [
    ...personal.map((a) => renderArtifact(a, false)),
    ...overlay.slice(0, 24).map((a) => renderArtifact(a, true)),
  ].filter(Boolean);

  $("margin-panel").innerHTML = parts.length > 0
    ? parts.join("")
    : `<p class="empty-msg">Click any verse to highlight, add a note, or mount a commentary layer.</p>`;

  $("raw-status").textContent = diagCount === 0
    ? `Valid .leaf · ${userArtifacts.length} artifacts`
    : `${diagCount} diagnostic(s) in .leaf`;
}

function navigateTo(input: string): void {
  const parsed = leaf.parseRef(input);
  if (!parsed) {
    $("status-note").textContent = `Unknown reference "${input}"`;
    return;
  }
  book = parsed.book;
  chapter = parsed.chapter ?? 1;
  selectedRef = parsed.verseStart ? `${parsed.book}.${chapter}.${parsed.verseStart}` : null;
  void renderChapter();
}

function stepChapter(delta: -1 | 1): void {
  const books = leaf.booksCatalog().filter((b) => b.testament !== "DC");
  const idx = books.findIndex((b) => b.code === book);
  if (idx < 0) return;
  const nextCh = chapter + delta;
  if (nextCh >= 1 && nextCh <= books[idx].chapters) {
    chapter = nextCh;
  } else if (delta > 0 && idx + 1 < books.length) {
    book = books[idx + 1].code;
    chapter = 1;
  } else if (delta < 0 && idx > 0) {
    book = books[idx - 1].code;
    chapter = books[idx - 1].chapters;
  }
  selectedRef = null;
  void renderChapter();
}

async function boot(): Promise<void> {
  leaf = await loadInterleaf(wasmUrl);
  saveSource(source, false);

  $("nav-form").addEventListener("submit", (e) => {
    e.preventDefault();
    navigateTo($<HTMLInputElement>("ref-input").value.trim());
  });
  $("prev-ch").addEventListener("click", () => stepChapter(-1));
  $("next-ch").addEventListener("click", () => stepChapter(1));
  $("tr-select").addEventListener("change", (e) => {
    translation = (e.target as HTMLSelectElement).value;
    void renderChapter();
  });
  $("layer-select").addEventListener("change", (e) => {
    activeLayer = (e.target as HTMLSelectElement).value as LayerId;
    void renderChapter();
  });

  $("verses").addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-ref]");
    if (!el) return;
    selectedRef = el.dataset.ref ?? null;
    void renderChapter();
  });

  $("composer").addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-style]");
    if (!btn || !selectedRef) return;
    const style = btn.dataset.style as MarkStyle;
    saveSource(leaf.applyMutation({ op: "applyGuiMark", source, ref: selectedRef, style, actor: "human:reader" }));
    void renderChapter();
  });

  $("note-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $<HTMLInputElement>("note-input");
    const text = input.value.trim();
    if (!text || !selectedRef) return;
    const stmt = `note:\n    ${text.replace(/\n/g, "\n    ")}`;
    saveSource(leaf.applyMutation({ op: "insertIntoRefBlock", source, ref: selectedRef, stmt }));
    input.value = "";
    void renderChapter();
  });

  $("margin-panel").addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-jump]");
    if (btn?.dataset.jump) navigateTo(btn.dataset.jump);
  });

  $("raw-leaf").addEventListener("input", (e) => {
    saveSource((e.target as HTMLTextAreaElement).value, false);
    const doc = leaf.parse(source);
    renderStudyMargin(doc.artifacts, doc.diagnostics.length);
  });

  $("import-file").addEventListener("change", async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    saveSource(await file.text());
    void renderChapter();
  });

  $("export-btn").addEventListener("click", () => {
    const blob = new Blob([source], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "study.leaf";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  await renderChapter();
}

void boot();
