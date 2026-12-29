# AI Hub Leaderboard

AI developer and architect hub for selecting models, comparing retrieval capabilities, designing AI applications and estimating deployment costs.

**[Live application](https://aihub-leaderboard.web.app/)** · [GitHub Pages mirror](https://sasireddyvari.github.io/aihub-leaderboard/)

## Implemented capabilities

- Designed capability-specific recommendations for general AI, agents and retrieval-augmented generation.
- Integrated Arena rankings, MTEB embedding and reranking benchmarks, and OpenRouter API pricing.
- Implemented model-family availability checks using Hugging Face weight metadata and Ollama manifests.
- Developed readable ranking positions, categorized filters, model comparisons and CSV export.
- Built architecture guidance for RAG, agents, document intelligence and forecasting, with GPU-weight and vector-storage estimators.
- Established daily data refresh, responsive browser tests and synchronized deployment to Firebase Hosting and GitHub Pages.

## Architecture

```mermaid
flowchart LR
    A[Arena] --> E[Python snapshot builder]
    B[MTEB] --> E
    C[OpenRouter] --> E
    D[Hugging Face / Ollama] --> E
    E --> F[Validated static snapshot]
    F --> G[Firebase Hosting]
    F --> H[GitHub Pages]
```

The application uses HTML, CSS and JavaScript for the static dashboard. The Python build discovers Arena categories dynamically and retains published ranks and scores. The Streamlit companion supports historical exploration.

## Data and comparison

| Source | Purpose |
| --- | --- |
| [Arena](https://arena.ai/leaderboard) | Published model rankings |
| [MTEB](https://leaderboard.mteb.org/) | Embedding retrieval and reranking |
| [OpenRouter](https://openrouter.ai/models) | API pricing and workload estimates |
| [Hugging Face](https://huggingface.co/models) and [Ollama](https://ollama.com/library) | Model-family availability |

Arena data: [Leaderboard Dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Benchmark ranks are comparable within their respective task sets, not accuracy percentages. MTEB comparisons require complete task-type coverage; API quality comparisons require exact model matches. Weight availability is not confirmation of exact benchmark configuration, commercial usage rights or runtime compatibility. Deployment and cost calculators provide estimates.

## Run locally

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python build_site.py
python -m http.server 8080 --directory _site
```

For historical exploration, run `streamlit run app.py`. No model API key is required.

## Automated deployment

GitHub Actions refreshes the data at 03:23 UTC daily, on master pushes and on manual dispatch. Both hosting services receive the same validated artifact; the last successful release remains available if a build fails.

Firebase deployment uses repository variable `FIREBASE_PROJECT_ID` and secret `FIREBASE_SERVICE_ACCOUNT`. Credentials are maintained in GitHub Actions, never in source control. See the [Firebase deployment action](https://github.com/FirebaseExtended/action-hosting-deploy) for credential setup.

## Validation

```bash
python -m pytest -q
node --check site/app.js
```

On code pushes and manual runs, Chromium checks the interface across seven viewport widths. The Firebase deployment job verifies the public title and matching data snapshot.
