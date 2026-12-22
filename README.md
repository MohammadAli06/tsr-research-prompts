# TSR Islamic Research Prompt Generator

A standalone prompt builder for the [TSR HTML reader](https://tsr-hadith-reader.vercel.app/collections). It prepares a research question, source links and citation instructions for ChatGPT, Gemini or Claude. It never answers the question.

## URL mode

Enter a question such as “Importance of Namaz” or “Tafsir of Ayatul Kursi”. General mode infers likely sources. Pick a specific research mode or use Manual to control the selection. Arabic keywords override dictionary suggestions. Verse links support AlVahy and AlTafsir. AlTafsir searches use the Bakri collection with a source filter.

Generate up to eight links, review them and edit the URLs before copying. Copy and open places the prompt on the clipboard and opens the chosen app. Paste it there yourself. The browser may require clipboard permission.

## Development

Use Node.js 24 and run `npm ci`, then `npm run build`. The build runs the offline tests and copies the application files into `dist/`. Serve that directory at the root of a static HTTP server for local testing. Run `npm run verify` separately to check live reader results.

## Vercel

Import the repository root with the Other framework preset. The included Vercel configuration builds the static site, redirects `/` to `/ai` and serves the generator there. No credentials or environment variables are required. The original reader is deployed independently.
