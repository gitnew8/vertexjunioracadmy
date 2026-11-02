# NCERT Chapter Title Extraction

This utility inspects the first page of the catalogue's chapter PDFs and stores **candidates for human review**. It does not silently publish guesses as verified chapter titles.

## Windows setup

```powershell
py -3 -m venv .venv
.\.venv\Scripts\activate
python -m pip install -r tools/ncert-title-requirements.txt
python tools/extract_ncert_chapter_titles.py --class 1 --workers 2
```

Run all classes (resumable; already verified titles are skipped):

```powershell
python tools/extract_ncert_chapter_titles.py --all --workers 3
```

Omit `--all` to process all 12 classes; or use `--class 6 --limit 30` to test a small batch first.

## Review before publishing

- The script adds `chapterTitleCandidate`, confidence, and extraction status to each class JSON.
- It writes `ncert-chapter-title-review.csv` for checking the result against the PDF.
- Only after review should a title be copied to `chapterTitle` and marked with `chapterTitleSource`.
- Scanned PDFs without selectable text are reported as `no-selectable-text`; they need OCR and manual review.
- Downloads are limited to 18 MB each and use low concurrency. Respect the PDF host's terms and rate limits.

No database, login, or Lovable Cloud settings are changed.
