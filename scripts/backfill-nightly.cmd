@echo off
rem Nightly chunk of the history load (Windows Task Scheduler). Opens up to %1 (default 4,000) other-department
rem invoices, newest month first; stops early if Zoho's daily limit is reached and continues on the next run.
cd /d "%~dp0.."
set BUDGET=%1
if "%BUDGET%"=="" set BUDGET=4000
call npm run backfill -- 2025-01 2026-10 --company %BUDGET% >> backfill-nightly.local.log 2>&1
