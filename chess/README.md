# Chess: how to publish

This zip has two parts:

```
site/                    <- THE WEBSITE. This is the folder you upload.
  index.html, style.css, app.js, favicon.svg, _headers
  img/pieces/*.png       the 12 piece images
  audio/*.wav            the two castling cutscene sounds
  engine/                Stockfish 18 lite (WASM) + its licence
wrangler.workers.jsonc   OPTIONAL, only for the command-line "wrangler deploy" route
README.md                this file
```

Upload only the contents of `site/`. Do not put `wrangler.workers.jsonc` or this README inside it:
the Cloudflare Pages dashboard uploader rejects any folder that contains a wrangler config
("This uploader does not yet support projects that require a build process").

## Test locally first

Web Workers and WebAssembly do not run from `file://`, so serve the folder:

    cd site
    python3 -m http.server 8080

then open http://localhost:8080

## Option A: Cloudflare dashboard, drag and drop (easiest)

1. dash.cloudflare.com > Workers & Pages > Create > Pages > Upload assets
   (labels move around; look for "Pages" and "Direct Upload").
2. Name the project (it becomes https://NAME.pages.dev).
3. Drag the `site` folder (or its contents) into the upload box > Deploy.
4. Open the .pages.dev link. Update later: project > Create deployment > upload again.

## Option B: Git (auto-deploys on every push)

1. Put the contents of `site/` in a GitHub/GitLab repo (index.html at the repo root).
2. Workers & Pages > Create > connect the repo. Build command: leave empty. Output directory: `/`.

## Option C: command line, Pages

    npx wrangler login
    npx wrangler pages deploy site --project-name chess

## Option D: command line, Workers static assets

Run from the folder that contains `wrangler.workers.jsonc` (this one):

    npx wrangler login
    npx wrangler deploy -c wrangler.workers.jsonc

## Custom domain

Project > Custom domains > Set up a domain. Easiest if the domain's DNS is already on Cloudflare.

## Notes

- Limits I know of (check Cloudflare's docs, they change): 25 MiB per file on Pages. The biggest file here is the 7 MB engine.
- HTML/JS/CSS revalidate by default, so a hard refresh shows edits. `_headers` gives images, audio and the engine a one-year cache; rename a file if you change it.

## Before going public

- Pieces and sounds: `img/pieces/*.png` were cut from a chess.com screenshot and `audio/*.wav` are clips from Jujutsu Kaisen. Fine for private use; replace them with assets you have rights to before sharing widely. Keep the same file names (pieces: 100x100 transparent PNG named wK wQ wR wB wN wP bK bQ bR bB bN bP). If you change the sounds, update `const CA={...}` in app.js (`sa` seconds of scream, `on` clap onset in the clip, `env` loudness curve).
- Stockfish is GPLv3: keep `site/engine/Copying.txt`, `site/engine/README.txt` and the credit/source links in the page footer.
- Bigger engines (full strength, multi-thread) are in the npm package `stockfish`. The full build is over 100 MB (too big for Pages; host it on Cloudflare R2), and multi-thread builds need COOP/COEP headers. Point `new Worker(...)` in app.js at the new file.

## Planned (placeholders in the sidebar)

Online 1v1, accounts, puzzles, lessons, game history. Online play would need a small backend, e.g. Cloudflare Workers + Durable Objects.
