@echo off
rem Nightly chunk of the history load (Windows Task Scheduler). Up to 4,000 other-department invoices,
rem newest month first; stops early if Zoho's daily limit is reached and continues on the next run.
cd /d "%~dp0.."
call npm run backfill -- 2025-01 2026-10 --company 4000 >> backfill-nightly.local.log 2>&1
