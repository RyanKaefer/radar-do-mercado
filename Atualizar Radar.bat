@echo off
rem Roda uma rodada do Radar automatico neste PC (coleta, valida e publica no site).
cd /d "%~dp0"
node ferramentas\radar\rodar.mjs
node projecao\gerar.mjs > nul
echo.
echo Relatorio completo em ferramentas\radar\relatorio.txt
pause
