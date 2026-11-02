#!/usr/bin/env python3
"""Extract candidate chapter titles from the first page of NCERT chapter PDFs.

The script is resumable and conservative: it stores candidates for review instead of
publishing uncertain OCR/text guesses as verified chapter titles.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import fitz
import requests

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "public" / "data"
USER_AGENT = "VertexJuniorAcademy-NCERT-Catalogue/1.0 (chapter-title-indexing)"
TIMEOUT = (15, 45)
MAX_BYTES = 18 * 1024 * 1024
SKIP_WORDS = {
    "ncert", "national council of educational research and training",
    "textbook", "reprint", "edition", "chapter", "contents", "index",
    "government of india", "all rights reserved", "rationalised",
}
TITLE_RE = re.compile(r"^[\w][\w\s,;:!?()'’&./+-]{2,100}$", re.UNICODE)


def clean_line(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip(" \t\r\n|:-")


def candidate_from_pdf(pdf_bytes: bytes) -> tuple[str | None, float, str]:
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        if not doc.page_count:
            return None, 0.0, "empty-pdf"
        page = doc[0]
        blocks = page.get_text("dict").get("blocks", [])
        spans: list[tuple[float, float, str]] = []
        for block in blocks:
            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    text = clean_line(span.get("text", ""))
                    if text:
                        spans.append((float(span.get("size", 0)), float(span.get("bbox", [0, 0, 0, 0])[1]), text))
        if not spans:
            return None, 0.0, "no-selectable-text"
        max_size = max(s[0] for s in spans)
        page_height = float(page.rect.height)
        ranked = []
        for size, y, text in spans:
            low = text.casefold()
            if len(text) < 4 or len(text) > 110:
                continue
            if any(word in low for word in SKIP_WORDS):
                continue
            if not TITLE_RE.match(text):
                continue
            if re.fullmatch(r"[\d\s.]+", text):
                continue
            # Prefer large type near the top half of the page.
            score = (size / max(max_size, 1)) * 0.72 + (0.28 if y < page_height * 0.55 else 0)
            ranked.append((score, text))
        if not ranked:
            return None, 0.0, "no-title-like-line"
        ranked.sort(reverse=True)
        best_score, best = ranked[0]
        # Merge a second adjacent title line when both have similarly large font.
        chosen = [best]
        for score, text in ranked[1:]:
            if len(chosen) >= 2:
                break
            if score >= best_score * 0.86 and text.casefold() not in best.casefold():
                chosen.append(text)
        title = clean_line(" ".join(chosen))
        if len(title) > 110:
            title = best
        confidence = min(0.95, max(0.2, best_score))
        doc.close()
        return title, confidence, "first-page-text"
    except Exception as exc:
        return None, 0.0, f"pdf-parse-error:{type(exc).__name__}"


def fetch_candidate(row: dict[str, Any]) -> dict[str, Any]:
    url = row.get("pdf_url", "")
    if not isinstance(url, str) or urlparse(url).scheme != "https":
        return {"code": row.get("code"), "candidate": None, "confidence": 0, "status": "invalid-url"}
    try:
        response = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=TIMEOUT, stream=True)
        response.raise_for_status()
        chunks, total = [], 0
        for chunk in response.iter_content(128 * 1024):
            if not chunk:
                continue
            total += len(chunk)
            if total > MAX_BYTES:
                return {"code": row.get("code"), "candidate": None, "confidence": 0, "status": "pdf-over-size-limit"}
            chunks.append(chunk)
        content = b"".join(chunks)
        if not content.startswith(b"%PDF"):
            return {"code": row.get("code"), "candidate": None, "confidence": 0, "status": "source-not-pdf"}
        title, confidence, status = candidate_from_pdf(content)
        return {"code": row.get("code"), "candidate": title, "confidence": round(confidence, 2), "status": status}
    except requests.RequestException as exc:
        return {"code": row.get("code"), "candidate": None, "confidence": 0, "status": f"download-error:{type(exc).__name__}"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--class", dest="class_id", type=int, choices=range(1, 13), help="Only process one class (1-12)")
    parser.add_argument("--all", action="store_true", help="Process all 12 classes (the default when --class is omitted)")
    parser.add_argument("--limit", type=int, default=0, help="Maximum new PDFs to inspect per class file (0 = all)")
    parser.add_argument("--workers", type=int, default=3, help="Concurrent downloads (keep low to respect source servers)")
    parser.add_argument("--retry-errors", action="store_true", help="Retry previous failed candidates")
    args = parser.parse_args()
    classes = [args.class_id] if args.class_id else list(range(1, 13))
    review_rows: list[dict[str, Any]] = []
    totals = {"checked": 0, "candidate": 0, "failed": 0, "skipped": 0}

    for class_id in classes:
        path = DATA_DIR / f"ncert-chapters-class-{class_id}.json"
        rows = json.loads(path.read_text(encoding="utf-8"))
        pending = []
        for row in rows:
            if row.get("chapterTitle"):
                totals["skipped"] += 1
                continue
            if row.get("chapterTitleCandidate") and not args.retry_errors:
                totals["skipped"] += 1
                continue
            pending.append(row)
        if args.limit:
            pending = pending[:args.limit]
        print(f"Class {class_id}: {len(pending)} PDFs queued", flush=True)
        with ThreadPoolExecutor(max_workers=max(1, min(args.workers, 5))) as pool:
            futures = {pool.submit(fetch_candidate, row): row for row in pending}
            for future in as_completed(futures):
                row = futures[future]
                result = future.result()
                row["chapterTitleCandidate"] = result["candidate"]
                row["chapterTitleConfidence"] = result["confidence"]
                row["chapterTitleExtractionStatus"] = result["status"]
                review_rows.append({
                    "class": class_id,
                    "subject": row.get("subjectLabel"),
                    "book": row.get("bookTitle"),
                    "medium": row.get("medium"),
                    "chapterNo": row.get("chapterNo"),
                    "code": row.get("code"),
                    "pdf_url": row.get("pdf_url"),
                    **result,
                })
                totals["checked"] += 1
                if result["candidate"]:
                    totals["candidate"] += 1
                else:
                    totals["failed"] += 1
                if totals["checked"] % 20 == 0:
                    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
                    print(f"Progress: {totals}", flush=True)
                time.sleep(0.03)

        path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Saved {path.name}", flush=True)

    report = ROOT / "ncert-chapter-title-review.csv"
    import csv
    with report.open("w", newline="", encoding="utf-8-sig") as handle:
        fields = ["class", "subject", "book", "medium", "chapterNo", "code", "candidate", "confidence", "status", "pdf_url"]
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(review_rows)
    print(f"Finished: {totals}; review report: {report}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
