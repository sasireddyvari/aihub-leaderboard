# AI Model Leaderboard

A lightweight Streamlit dashboard for published AI model rankings. Discover the leading models by capability, compare scores, filter by organization and license, and explore historical results without maintaining hardcoded model rankings.

## Public web dashboard

GitHub Pages deployment is configured at the expected URL:
https://sasireddyvari.github.io/ai-model-leaderboard/

Enable Settings → Pages → Source → GitHub Actions once. The Publish leaderboard workflow builds the static dashboard and refreshes the Arena snapshot daily at 03:23 UTC (06:23 Kuwait time), on master pushes and on manual dispatch. The last successful deployment remains available if a refresh fails. The landing page groups nine primary recommendation KPIs and three specialized task picks, with dedicated permissive/custom-license/proprietary shortlists. The default table is limited to ten rows with load-more controls. An inventory records each published arena/category and license count. The API price advisor retrieves the public OpenRouter catalog on each build, estimates token-only cost for 1,000 requests, and optionally ranks exact unambiguous Arena text matches under a user budget. Provider route prices are not official direct-provider rates or consumer subscription charges. Missing pricing does not block Arena publication. ChatGPT, Gemini and Claude subscription guidance links to official plans; account-specific access is not inferred. OpenEvals and deployment resources are linked, not scraped. Versioned JS/CSS/JSON assets prevent mixed cached releases. The landing page shows benchmark-based picks for agentic AI, permissively licensed open-weight candidates, proprietary agents, RAG (search factuality proxy; explicitly labeled document-understanding fallback for permissive candidates only), general AI, coding and vision. Picks preserve the original rank and publication date, and are calculated from the current snapshot without hardcoded model names. Only explicit recognized permissive licenses qualify for open-weight shortlists; custom and unknown licenses are excluded and actual weight access must be verified. The web dashboard includes category, organization and license filters, search, model comparison, CSV export, dark/light mode, and snapshot freshness. The rankings switch to stacked, labeled cards at phone/tablet widths (800px or less); all six fields and comparison controls remain available without horizontal scrolling. Desktop retains a conventional table. Historical charts remain available in the Streamlit application.

For local static preview:

```bash
pip install -r requirements.txt
python build_site.py
python -m http.server 8080 --directory _site
```

## Architecture

```mermaid
flowchart LR
    A[Arena public dataset] --> B[Hugging Face revision and file discovery]
    B --> C[Normalize published scores and ranks]
    C --> D[Hourly Streamlit cache]
    D --> E[Interactive leaderboard and CSV]
```

## Implemented capabilities

- Integrated the public Arena dataset with dynamic discovery of available leaderboards and immutable source revisions.
- Implemented category-specific rankings using the publisher's original rank and score fields, including rating, score and index_score schemas.
- Developed organization, license and model-name filters, comparisons, historical score charts and CSV export.
- Added published-date and retrieval-time indicators, hourly cache expiry and manual refresh.
- Established schema and ranking tests and CI validation.

## Run

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
streamlit run app.py
```

Open the URL printed by Streamlit. No model API key or GPU is required. Internet access to Hugging Face is needed. Select an arena and category to see the highest published rank. License filters use the publisher's labels; verify model license terms before deployment. Historical data is loaded only on request and may be larger than the latest snapshot.

## Testing

```bash
python -m pytest -q
```

The Pages workflow also checks responsive layouts and interactions in Chromium at 320–1440px on push and manual runs. The unit tests use synthetic rows to verify schema handling and category/date isolation. Live source availability depends on Hugging Face and Arena publication. The Pages workflow refreshes its snapshot daily; Streamlit continues to fetch data on demand.

## Data attribution

Source: [Arena Leaderboard Dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset), published by Arena under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The dashboard filters and visualizes the published data; it does not conduct independent model evaluations. See [Arena](https://arena.ai/leaderboard) for methodology and official rankings. Different benchmark scores are not interchangeable and historical methodology changes can affect comparisons.
