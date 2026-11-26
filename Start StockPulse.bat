@echo off
rem Starts the StockPulse alert engine in a minimized window and opens the dashboard.
rem Close the minimized "StockPulse" window to stop alerts.
cd /d "%~dp0"
start "StockPulse" /min python server.py --open
