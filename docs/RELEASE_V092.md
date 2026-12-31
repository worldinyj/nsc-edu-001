# v0.9.2 release stability

Run `bash scripts/test-regression.sh` on Linux with GNU timeout installed; each test file is bounded to 100 seconds. Run `python3 -m unittest discover -s tests -p '*_test.py'` separately. The regression runner does not replace actual browser and Firebase tests.

Admin requests are serialized in one process (at most eight pending including the running request); individual Python execution is limited to 20 seconds. Queue wait may exceed browser request timeout. Do not run multiple registry writers, including CLI writers, during web administration. Shutdown drains HTTP connections for up to 30 seconds; outstanding operations may be interrupted at deadline. Check registry state after interruption.

Backup: stop all writers, copy the complete content registry and original source artifacts to a restricted backup location; verify checksums and restore to a separate test directory first. Do not copy live session data to a public repository. Actual backup/restore verification and retention approval are pending.

Release remains blocked pending SDK build, Docker, emulator, browser, AI Studio and education-site validation. Do not relax frame policies or enable production as a workaround. Git patch is based on the original planning snapshot, not verified remote HEAD.
