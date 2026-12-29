import pandas as pd
import pytest
from leaderboard import normalize, latest_category


def sample(score):
    return pd.DataFrame([
        dict(model_name="A", rank=2, category="overall", leaderboard_publish_date="2026-01-01", **{score: 100}),
        dict(model_name="B", rank=1, category="overall", leaderboard_publish_date="2026-01-02", **{score: 120}),
        dict(model_name="C", rank=2, category="overall", leaderboard_publish_date="2026-01-02", **{score: 110}),
        dict(model_name="D", rank=1, category="coding", leaderboard_publish_date="2026-01-03", **{score: 130}),
    ])


@pytest.mark.parametrize("score", ["rating", "score", "index_score"])
def test_score_types(score):
    rows, kind = normalize(sample(score))
    assert kind == score
    assert latest_category(rows, "overall")["model_name"].tolist() == ["B", "C"]
    assert latest_category(rows, "coding")["model_name"].tolist() == ["D"]


def test_bad_schema():
    with pytest.raises(ValueError):
        normalize(pd.DataFrame({"model_name": ["A"]}))


def test_missing_metadata():
    rows, _ = normalize(sample("rating"))
    assert set(rows["license"]) == {"Unknown"}
