#!/usr/bin/env python3
"""Build data/radar-data.js from the OSS Hiring Radar snapshot (data/companies.json).

The browser page and the Node tests both import the data as an ES module, so no fetch
and no server are needed. Only the fields the site reads are kept in the module; the
full snapshot stays in data/companies.json. Run from the project folder:

    python scripts/build_data_module.py [source.json] [out.js]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data" / "companies.json"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "data" / "radar-data.js"

# Field lists below are the contract between this script and radar-core.js / radar-app.js.
# Add a field here when the page starts reading it.
COMPANY_FIELDS = (
    "id", "name", "tier", "tier_label", "city", "region", "drive_min", "peak_min",
    "fit_score", "fit", "note", "starter_count", "active_repo_count",
    "relevant_repo_count", "all_repo_count", "careers", "website",
)
REPO_FIELDS = (
    "full_name", "html_url", "language", "stars", "open_issues", "pushed_days",
    "archived", "active", "lang_weight", "score",
)
ISSUE_FIELDS = (
    "title", "url", "repo", "company", "company_id", "kind", "labels", "language",
    "comments", "repo_stars", "updated_days", "rank",
)
SELF_SERVE_FIELDS = (
    "company", "company_id", "tier", "tier_label", "drive_min", "full_name",
    "html_url", "description", "language", "stars", "pushed_days", "open_issues",
    "gfi_items", "hw_items", "issues_url",
)
SHORTLIST_FIELDS = (
    "id", "name", "tier", "tier_label", "city", "drive_min", "peak_min",
    "fit_score", "why", "top_repo", "top_repo_url",
)


def pick(source: dict, fields: tuple[str, ...]) -> dict:
    return {key: source[key] for key in fields if key in source}


def project(data: dict) -> dict:
    """Keep only the fields the site uses."""
    companies = []
    for company in data.get("companies", []):
        out = pick(company, COMPANY_FIELDS)
        out["orgs"] = [{"login": org["login"]} for org in company.get("orgs", []) if "login" in org]
        out["repos"] = [pick(repo, REPO_FIELDS) for repo in company.get("repos", [])]
        companies.append(out)
    origin = data.get("origin", {})
    return {
        "generated_at": data.get("generated_at"),
        "reference_date": data.get("reference_date"),
        "origin": {"name": origin.get("name")},
        "companies": companies,
        "all_starter_issues": [pick(issue, ISSUE_FIELDS) for issue in data.get("all_starter_issues", [])],
        "self_serve": [pick(repo, SELF_SERVE_FIELDS) for repo in data.get("self_serve", [])],
        # Only the count is shown; keep the ids so the size still says 32.
        "no_oss": [company.get("id") for company in data.get("no_oss", [])],
        "shortlist": [pick(item, SHORTLIST_FIELDS) for item in data.get("shortlist", [])],
    }


def main() -> int:
    full = json.loads(SRC.read_text(encoding="utf-8"))
    data = project(full)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    text = (
        "// Generated from data/companies.json by scripts/build_data_module.py.\n"
        "// Do not edit by hand: change the snapshot JSON and run the script again.\n"
        f"export const RADAR = {payload};\n"
    )
    OUT.write_text(text, encoding="utf-8", newline="\n")

    companies = data["companies"]
    print(f"Wrote {OUT} ({OUT.stat().st_size:,} bytes; source {SRC.stat().st_size:,} bytes)")
    print(
        f"companies={len(companies)} issues={len(data['all_starter_issues'])} "
        f"self_serve={len(data['self_serve'])} no_oss={len(data['no_oss'])} "
        f"shortlist={len(data['shortlist'])}"
    )
    print(f"public_repos_scanned={sum(c.get('all_repo_count', 0) for c in companies)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
