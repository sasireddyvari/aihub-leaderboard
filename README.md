# AI Model Leaderboard

A lightweight Streamlit dashboard for published AI model rankings. Discover the leading models by capability, compare scores, filter by organization and license, and explore historical results without maintaining hardcoded model rankings.

## Public web dashboard

GitHub Pages deployment is configured at the expected URL:
https://sasireddyvari.github.io/ai-model-leaderboard/

Enable Settings → Pages → Source → GitHub Actions once. The Publish leaderboard workflow builds the static dashboard and refreshes the Arena snapshot daily at 03:23 UTC (06:23 Kuwait time), on master pushes and on manual dispatch. The last successful deployment remains available if a refresh fails. The static site presents six concise hosted/downloadable picks for text, agents and RAG, and separate tabs for open models, cost, rankings and resources. Model-family availability checks inspect official Hugging Face repository metadata for weight files and exact-name Ollama registry manifests for local model blobs; they check up to 80 families drawn from the first 14 open-license candidates per relevant overall board. A match is not verification of the exact benchmark configuration, open-source licensing, runtime compatibility, or hardware fit. Models without evidence are listed separately. RAG uses search factuality or a labeled document-understanding fallback. API cost estimates use OpenRouter rates with exact Arena model matching. The site uses versioned assets and responsive ranking cards; the refresh date is displayed in the header. Historical charts remain available in Streamlit.

For local static preview:

```bash
pip install -r requirements.txt
python build_site.py
python -m http.server 8080 --directory _site
```

## Developer intelligence

The homepage shows benchmark positions rather than raw ratings; original values remain in expandable details and CSV. The Embeddings tab fetches a small MTEB Multilingual v2 retrieval/reranking summary on each build, comparing full task-type coverage only. A source failure is isolated and shown as unavailable. The Build & deploy tab offers rule-based architecture patterns, weight-only GPU memory and raw vector storage calculators. BFCL is linked for function-calling evaluation; no BFCL scores are imported. Model news and verified runtime compatibility are separate roadmap items.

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
