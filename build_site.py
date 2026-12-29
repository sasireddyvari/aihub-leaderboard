"""Build a static site from one immutable Arena dataset revision."""
import json
import hashlib
import shutil
from pathlib import Path

from leaderboard import catalog, read_board, latest_category, fetched_at

from recommendations import recommendations, classify, select_board, TEXT
from pricing import load_prices
from availability import enrich
from retrieval import load_retrieval

ROOT = Path(__file__).resolve().parent


def build(output=ROOT / "_site"):
    revision, configs = catalog()
    boards = []
    for config in configs:
        data, score_type = read_board(config, revision)
        for category in sorted(data["category"].unique()):
            rows = latest_category(data, category)
            if rows.empty:
                continue
            fields = ["rank", "model_name", "organization", "license", "score", "published"]
            records = json.loads(rows[fields].to_json(orient="records"))
            boards.append({"arena": config, "category": category,
                           "score_type": score_type, "rows": records})
    if not boards:
        raise RuntimeError("No validated leaderboards")
    inventory = classify(boards)
    availability = enrich(boards)
    text = select_board(boards, TEXT)
    prices = load_prices(text['rows'] if text else [])
    payload = {"revision": revision, "retrieved_at": fetched_at(), "boards": boards,
               "recommendations": recommendations(boards), "inventory": inventory, "prices": prices, "availability": availability, "retrieval": load_retrieval()}
    for info in inventory:
        print(f"Inventory {info['arena']}/{info['category']}: {info['rows']} rows {info['licenses']}")
    output.mkdir(parents=True, exist_ok=True)
    for file in (ROOT / "site").iterdir():
        if file.is_file():
            shutil.copy2(file, output / file.name)
    (output / "rankings.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    # Fingerprint assets and snapshot together, preventing stale JS/JSON combinations.
    index = output / "index.html"
    html = index.read_text(encoding="utf-8")
    for name in ("app.js", "style.css", "rankings.json"):
        path = output / name
        digest = hashlib.sha256(path.read_bytes()).hexdigest()[:12]
        versioned = path.with_name(f"{path.stem}-{digest}{path.suffix}")
        if name == "rankings.json":
            script = output / "app.js"
            script.write_text(script.read_text(encoding="utf-8").replace("rankings.json", versioned.name), encoding="utf-8")
        if name != "app.js":
            path.rename(versioned)
            html = html.replace(name, versioned.name)
    script = output / "app.js"
    versioned = script.with_name("app-" + hashlib.sha256(script.read_bytes()).hexdigest()[:12] + ".js")
    script.rename(versioned)
    index.write_text(html.replace("app.js", versioned.name), encoding="utf-8")
    for card in payload["recommendations"]:
        model = card["model"]
        print(f"Pick {card['id']}: {model['model_name'] if model else 'unavailable'}")
    print(f"Validated {len(boards)} categories across {len(configs)} arenas "
          f"({sum(len(b['rows']) for b in boards)} rows); revision {revision}")


if __name__ == "__main__":
    build()
