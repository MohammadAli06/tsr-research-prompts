# TSR Islamic Research Prompt Generator

A standalone prompt builder for the [TSR HTML reader](https://tsr-hadith-reader.vercel.app/collections). It prepares a research question, source links and citation instructions for ChatGPT, Gemini or Claude. It never answers the question.

## URL mode

Enter a question such as “Importance of Namaz” or “Tafsir of Ayatul Kursi”. General mode infers likely sources. Pick a specific research mode or use Manual to control the selection. Arabic keywords override dictionary suggestions. Verse links support AlVahy and AlTafsir. AlTafsir searches use the Bakri collection with a source filter.

Links mode sends keywords or verse references to TSR through the server. It includes the first available full record URL per search, then unresolved searches and remaining discovery links as space permits. Check relevance before copying. Generate up to eight links, review them and edit the URLs before copying. Copy and open places the prompt on the clipboard and opens the chosen app. Paste it there yourself. The browser may require clipboard permission.

## Full passages

Select Full passages and generate to search TSR through the server. Review up to three full records per link, expand the original and any supplied translation, then tick the records to include. The prompt includes the full text, reference metadata, passage ID and reader URL. The selection resets when links change. Click Search TSR to reload. A collections directory link cannot supply passage text. The app warns above 16,000 characters and never shortens a selected record. Oversized server responses fail explicitly.

## Optional OpenCode keywords

The checkbox is off by default. With it on, a question without manual keywords goes to OpenCode. Only validated keyword suggestions and collection IDs can supplement local detection. Explicit source choices and research modes take priority. Verse references must also be detected locally. Missing credentials, throttling, timeouts and invalid replies fall back to the dictionary.

Set `OPENCODE_API_KEY` only in Vercel's server environment and redeploy. For local development use an ignored .env.local file with standard NAME=value syntax. The optional `OPENCODE_MODELS` setting is a comma-separated list of up to three model IDs. Defaults are `deepseek-v4.1-flash-free,subq-savant-1.4-free,muse-ember-1.1-free`. [OpenCode restricts free chat models to its own client](https://opencode.ai/docs/console/api/inference). Expect dictionary fallback unless your configured models are accessible via the API. Check billing before setting other models.

The server limits keyword requests to eight per minute per IP and passage requests to 60. Counters live in memory per function instance and reset on cold starts. For a deployment with a paid key, configure a Vercel Firewall rate limit and provider spending cap as well.

## Development

Use Node.js 24 and run `npm ci`, then `npm run build`. The build runs the offline tests and copies the application files into `dist/`. Use `npx vercel dev` for local testing with both API routes. Static hosting alone supports URL mode with the dictionary. Run `npm run verify` separately to check live reader results.

## Vercel

Import the repository root with the Other framework preset. The included Vercel configuration builds the static site, redirects `/` to `/ai` and serves the generator there. Both prompt formats work without credentials. Only optional AI suggestions require a key. The original reader is deployed independently.
