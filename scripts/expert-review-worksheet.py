"""Build the expert review worksheet for the real-event (OPIS) cases.

The owner approved these cases on 2027-01-02; that is not an expert review.
This script lays out every case and question so a nuclear-safety or training
expert can record a verdict per question, without reading the JSON.

Usage:
  python3 scripts/expert-review-worksheet.py          # write the two files
  python3 scripts/expert-review-worksheet.py --check  # fail if they are out of date
"""
import argparse
import csv
import io
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
CATALOG = ROOT / "content/catalog.snapshot.json"
APPROVALS = ROOT / "content/owner-approvals.json"
MD_OUT = ROOT / "docs/opis/EXPERT_REVIEW_WORKSHEET.md"
CSV_OUT = ROOT / "docs/opis/expert-review-worksheet.csv"

CHECKS = [
    ("사실", "사실 요약이 보고서 쪽수의 내용과 맞는가"),
    ("원인", "원인과 '추정' 표시가 보고서 결론을 넘지 않는가"),
    ("장면", "가상 장면이 실제 사건과 구분되고 현장에서 있을 법한가"),
    ("보기", "세 보기가 모두 그럴듯하고, 권장 보기에 논란이 없는가"),
    ("해설", "권장 근거와 보기별 피드백이 절차·권한을 넘어서 지시하지 않는가"),
    ("속성", "10대 원칙·40개 속성 연결이 타당한가"),
    ("표현", "개인·기관을 탓하는 표현이 없는가"),
]
VERDICTS = "승인 / 수정 후 승인 / 제외"


def pages(refs):
    return ", ".join(f"{r.get('sourceId','')} p.{r.get('page','?')}" for r in refs or []) or "-"


def load():
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    approvals = json.loads(APPROVALS.read_text(encoding="utf-8"))
    hashes = dict(approvals.get("cases", []))
    weak = approvals.get("weakSource", {})
    cases = sorted((c for c in catalog if c.get("contentType") == "public_event"),
                   key=lambda c: c["caseId"])
    return cases, hashes, weak, approvals


def build():
    cases, hashes, weak, approvals = load()
    questions = sum(len(c.get("questions", [])) for c in cases)
    md = io.StringIO()
    w = md.write
    w("# SAFE CHOICE 실제 사건 사례 전문가 검토표\n\n")
    w("이 파일은 `scripts/expert-review-worksheet.py`가 사례 목록에서 만든다. 직접 고치지 말고 스크립트를 다시 돌린다.\n\n")
    w(f"- 대상: 실제 사건(OPIS 공개자료) 사례 {len(cases)}건, 질문 {questions}개\n")
    w(f"- 현재 상태: {approvals.get('approvedBy','')} 승인({approvals.get('approvedAt','')}). **전문가 검토 전**\n")
    w("- 근거 약함 사례는 표시해 두었다. 보고서 원문은 각 사례의 공식 링크로 연다.\n")
    w(f"- 판정은 질문마다 `{VERDICTS}` 중 하나로 적고, 수정이면 고칠 문장을 의견 칸에 적는다.\n")
    w("- 같은 내용을 표 계산기로 적으려면 `expert-review-worksheet.csv`를 쓴다.\n\n")
    w("## 질문마다 보는 항목\n\n")
    for key, text in CHECKS:
        w(f"- **{key}:** {text}\n")
    w("\n## 사례 목록\n\n| 사례 | 제목 | 발생 | 질문 | 근거 |\n|---|---|---|---|---|\n")
    for c in cases:
        e = c["event"]
        w(f"| {c['caseId']} | {e.get('title','')} | {e.get('occurredAt','')} | {len(c.get('questions', []))} | {'약함' if c['caseId'] in weak else '보고서'} |\n")
    for c in cases:
        e = c["event"]
        key = f"{c['caseId']}_v{c.get('version', 1)}"
        w(f"\n## {c['caseId']} · {e.get('title','')}\n\n")
        w(f"- 공식 사건: {e.get('officialEventId','')} ({e.get('facility','')}, {e.get('occurredAt','')})\n")
        link = next((s.get("officialUrl") for s in c.get("sources", []) if s.get("officialUrl")), "")
        if link:
            w(f"- 보고서: {link}\n")
        w(f"- 강사용 분석: `docs/opis/{key}.md`\n")
        w(f"- 승인 당시 내용 해시: `{hashes.get(key, '없음')[:16]}…`\n")
        if c["caseId"] in weak:
            w(f"- 근거 약함: {weak[c['caseId']]}\n")
        for q in c.get("questions", []):
            w(f"\n### {q['questionId']} {q.get('prompt','')}\n\n")
            w(f"{q.get('scenario','')}\n\n")
            for o in q.get("options", []):
                mark = " (권장)" if o.get("id") == q.get("recommendedOptionId") else ""
                w(f"- **{o.get('id')}{mark}:** {o.get('text','')} — {o.get('feedback','')}\n")
            w(f"\n권장 근거: {q.get('recommendationRationale') or '없음(정답 없는 토론형 질문)'}\n\n")
            w(f"근거 쪽수: {pages(q.get('evidenceRefs'))} · 속성: {', '.join(q.get('attributeCodes', [])) or '-'}\n\n")
            w("| 항목 | 맞음 | 고칠 점 |\n|---|---|---|\n")
            for k, _ in CHECKS:
                w(f"| {k} | ☐ | |\n")
            w(f"\n판정: ☐ 승인 ☐ 수정 후 승인 ☐ 제외 · 검토자: ______ · 날짜: ______\n")
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\r\n")
    writer.writerow(["사례", "버전", "질문", "질문 문장", "권장 보기", "근거 쪽수", "속성", "근거 약함"]
                    + [k for k, _ in CHECKS] + ["판정", "의견", "검토자", "날짜"])
    for c in cases:
        for q in c.get("questions", []):
            writer.writerow([c["caseId"], c.get("version", 1), q["questionId"], q.get("prompt", ""),
                             q.get("recommendedOptionId", ""), pages(q.get("evidenceRefs")),
                             " ".join(q.get("attributeCodes", [])), "예" if c["caseId"] in weak else ""]
                            + [""] * len(CHECKS) + ["", "", "", ""])
    return md.getvalue(), "\ufeff" + out.getvalue(), len(cases), questions


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    md, csv_text, n_cases, n_questions = build()
    if args.check:
        stale = [p.name for p, t in ((MD_OUT, md), (CSV_OUT, csv_text))
                 if not p.exists() or p.read_bytes() != t.encode("utf-8")]
        if stale:
            sys.exit("Out of date: " + ", ".join(stale) + " (run scripts/expert-review-worksheet.py)")
        print(f"Worksheet up to date: {n_cases} cases, {n_questions} questions")
        return
    MD_OUT.write_bytes(md.encode("utf-8"))
    CSV_OUT.write_bytes(csv_text.encode("utf-8"))
    print(f"Wrote worksheet for {n_cases} cases, {n_questions} questions")


if __name__ == "__main__":
    main()
