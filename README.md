# Mustapha Benkada — Portfolio

A single-page, dependency-free portfolio (plain HTML/CSS/JS — no build step).

## Preview locally

```bash
npx serve .
# or
python3 -m http.server 8080
```

## Deploy to GitHub Pages

### 1. Log in (one time)

```bash
gh auth login
```

Choose GitHub.com → HTTPS → Login with a web browser.

### 2. Create the repo and push

From this folder:

```bash
gh repo create mustapha-portfolio --public --source=. --remote=origin --push
```

### 3. Enable GitHub Pages

```bash
gh api repos/{owner}/{repo}/pages -X POST -f build_type=legacy -f source[branch]=main -f source[path]=/
```

Or in the browser: **Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)` → Save**.

Your site will be live at:

`https://<your-github-username>.github.io/mustapha-portfolio/`

(It can take 1–2 minutes after the first push.)

## Customize

- Content: `index.html`
- Styles: `assets/css/style.css`
- Interactions: `assets/js/main.js`
- CV: `assets/cv/`
- Project previews: `assets/img/projects/`

## SEO

- Meta, Open Graph, Twitter and JSON-LD tags live in the `<head>` of `index.html`.
- `robots.txt` and `sitemap.xml` sit at the root. Bump `<lastmod>` in the sitemap when the content changes.
- Social preview image: `assets/img/og-image.jpg` (1200×630). To regenerate it after editing `tools/og-image.html`:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
  --allow-file-access-from-files --virtual-time-budget=5000 --window-size=1200,630 \
  --screenshot="$PWD/og.png" "file://$PWD/tools/og-image.html"
sips -s format jpeg -s formatOptions 85 og.png --out assets/img/og-image.jpg && rm og.png
```

## Checks (Vercel CI)

`npm test` runs static checks with Node's built-in test runner: local links and images exist, in-page anchors resolve, images have alt text, SEO/Open Graph tags, the social image size, JSON-LD, `robots.txt` and `sitemap.xml`.

Vercel CI runs it on every push through Turborepo (`turbo.json`, task tagged `ci`). Locally: `npm install && npx turbo run test`.
