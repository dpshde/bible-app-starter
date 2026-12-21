# Bible App Starter

A minimal, zero-API-key Bible study app template (~200 lines of TypeScript, **one runtime dependency**).

- **Free Scripture text (zero API keys):** CC0 Berean Standard Bible (`BSB`), Public Domain `KJV`, and `WEB` via HelloAO Free Use Bible API.
- **85-book canonical reference engine:** Parses `Rom 8`, `Ps 23`, `Isa 52:13-53:12` against Paratext `v11n: eng` bounds using [`interleaf`](https://www.npmjs.com/package/interleaf) WASM.
- **Open-format user data (`.leaf`):** Highlights, margin notes, and cross-references live in one plain UTF-8 `.leaf` file—editable live, saved locally, and portable to [interleaf.bible](https://interleaf.bible), Obsidian, VS Code, or Git.
- **Built-in open commentaries & 341k cross-references:** Toggle Treasury of Scripture Knowledge (`tsk`), Matthew Henry, John Calvin, John Wesley, or Aquinas's *Catena Aurea* straight from the [Open `.leaf` Library](https://github.com/dpshde/interleaf-library).

## Quickstart

Click **Use this template** (or clone) and run:

```bash
bun install
bun run dev
```

*(Works identically with `npm install && npm run dev`.)*

## Architecture

| File | Role |
| --- | --- |
| [`src/bible.ts`](./src/bible.ts) | Fetches free `BSB` / `KJV` / `WEB` chapter JSON and per-book `.leaf` commentary shards from `https://interleaf.bible/library/` |
| [`src/main.ts`](./src/main.ts) | Wires `interleaf` WASM (`parse`, `parseRef`, `expandRef`, `applyMutation`, `format`) to passage reading, highlights, margin notes, commentary overlays, and `.leaf` import/export |
| [`src/styles.css`](./src/styles.css) | Paper reading surface + Matte Sumi Ink raw `.leaf` pane |

## Where to Go Next

- **More commentaries, creeds & Parquet data:** [`dpshde/interleaf-library`](https://github.com/dpshde/interleaf-library) · [`dpshade22/open-bible-commentaries`](https://huggingface.co/datasets/dpshade22/open-bible-commentaries) (18 packs, 223,812 notes, 346,406 cross-references)
- **Drop-in Web Component:** [`interleaf-embed`](https://www.npmjs.com/package/interleaf-embed) (`<interleaf-passage>`)
- **Multi-language SDKs, CLI, MCP & Spec:** [`dpshde/interleaf`](https://github.com/dpshde/interleaf) · [`SPEC.md`](https://github.com/dpshde/interleaf/blob/main/SPEC.md) · [Build a `.leaf` Client](https://interleaf.bible/docs/automate/build-a-client)

## License

MIT — see [`LICENSE`](./LICENSE).
