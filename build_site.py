"""Build a static site from one immutable Arena dataset revision."""
import json
import shutil
from pathlib import Path

from leaderboard import catalog, read_board, latest_category, fetched_at

from recommendations import recommendations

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
    payload = {"revision": revision, "retrieved_at": fetched_at(), "boards": boards, "recommendations": recommendations(boards)}
    output.mkdir(parents=True, exist_ok=True)
    for file in (ROOT / "site").iterdir():
        if file.is_file():
            shutil.copy2(file, output / file.name)
    (output / "rankings.json").write_text(
        json.dumps(payload, ensure_ascii=False, allow_nan=False), encoding="utf-8")
    for card in payload["recommendations"]:
        model = card["model"]
        print(f"Pick {card['id']}: {model['model_name'] if model else 'unavailable'}")
    print(f"Validated {len(boards)} categories across {len(configs)} arenas "
          f"({sum(len(b['rows']) for b in boards)} rows); revision {revision}")


if __name__ == "__main__":
    build()
