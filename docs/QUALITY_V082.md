# v0.8.2 — fictional catalog and aggregate archive

- Two new fictional demos, DEMO-0002 and DEMO-0003, ship as explicitly allowlisted samples, not verified OPIS events. Review educational suitability before classroom use. Original sample remains unchanged.
- Catalog metadata includes question attribute codes; instructor selector searches case title, ID, or code (e.g. DM2, RC2). Full principle-name filtering remains pending.
- GET /api/archive uses the existing teacher-only analytics authorization. Only completed sessions are exportable. The JSON omits session code, credentials, identities and raw votes; rounds below three responses omit totals and distributions. Coverage counts questions by attribute, not learning outcomes. Small-cell inference remains possible in disclosed aggregate data; review before external sharing.
- Archive is a manual local download, not a persistent server database. Existing four-hour session expiry remains unchanged. Long-term server retention, cross-session aggregation, and privacy policy require separate design/approval.
- HTTP tests now use dynamic ports, bounded fetches and explicit child cleanup; suite runs serially to reduce resource contention. Previous timeout root cause not proven.
- Firebase, browser, AI Studio and remote GitHub remain unverified. No deployment.
