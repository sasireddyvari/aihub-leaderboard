"""Read Arena's public dataset without hardcoded model names or scores."""
from datetime import datetime, timezone
from math import isfinite

import pandas as pd
from huggingface_hub import HfApi, hf_hub_download

DATASET = "lmarena-ai/leaderboard-dataset"
SOURCE = "https://huggingface.co/datasets/" + DATASET


def catalog():
    api = HfApi()
    revision = api.dataset_info(DATASET).sha
    paths = api.list_repo_files(DATASET, repo_type="dataset", revision=revision)
    configs = sorted({p.split("/")[0] for p in paths
                      if "/" in p and p.split("/")[-1].startswith("latest-")
                      and p.endswith(".parquet")})
    if not configs:
        raise ValueError("No latest leaderboard files found")
    return revision, configs


def normalize(frame):
    required = {"model_name", "category", "rank", "leaderboard_publish_date"}
    if not required <= set(frame.columns):
        raise ValueError("Unexpected Arena schema")
    score = next((key for key in ("index_score", "rating", "score", "raw_score")
                  if key in frame and frame[key].notna().any()), None)
    if score is None:
        raise ValueError("No published score column")
    data = frame.copy()
    data["published"] = pd.to_datetime(data["leaderboard_publish_date"], utc=True,
                                      errors="raise").dt.strftime("%Y-%m-%d")
    data["rank"] = pd.to_numeric(data["rank"], errors="raise")
    data["score"] = pd.to_numeric(data[score], errors="raise")
    data = data.dropna(subset=["model_name", "category", "rank", "score", "published"])
    if data.empty or not data["score"].map(isfinite).all() or (data["rank"] < 1).any():
        raise ValueError("Invalid leaderboard values")
    for name in ("organization", "license"):
        if name not in data:
            data[name] = "Unknown"
        data[name] = data[name].fillna("Unknown").astype(str)
    return data, score


def read_board(config, revision, split="latest"):
    if split not in ("latest", "full"):
        raise ValueError("Unsupported split")
    paths = HfApi().list_repo_files(DATASET, repo_type="dataset", revision=revision)
    selected = sorted(p for p in paths if p.startswith(f"{config}/{split}-")
                      and p.endswith(".parquet"))
    if not selected:
        raise ValueError("No files for this leaderboard")
    frames = [pd.read_parquet(hf_hub_download(DATASET, p, repo_type="dataset",
                                             revision=revision)) for p in selected]
    return normalize(pd.concat(frames, ignore_index=True))


def latest_category(data, category):
    selected = data[data["category"] == category].copy()
    if selected.empty:
        return selected
    selected = selected[selected["published"] == selected["published"].max()]
    return selected.sort_values(["rank", "model_name"], kind="stable")


def fetched_at():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
