# Ctrl+Z for Bugs — VS Code Extension

> *"If you can't reproduce it, replay it."*

**Ctrl+Z for Bugs** is an AI-powered development failure intelligence and evidence replay tool for VS Code. When an error occurs in your terminal, the extension automatically captures the execution context into a structured **Bug Capsule**, navigates directly to the failing source code, provides AI root-cause analysis, and lets you step through a reconstructed replay of the failure evidence.

---

## Features

- **Automated Terminal Monitoring**: Detects unhandled runtime errors (`TypeError`, `ReferenceError`, python tracebacks, compilation errors) via VS Code Terminal Shell Integration.
- **Bug Capsule Capture**: Automatically packages error details, terminal commands, stack traces, surrounding source code context, git state, and environment metadata.
- **Instant Source Navigation**: Jump directly to the failing line and column in your editor with a single click.
- **AI Bug Analysis**: Integrates with the Ctrl+Z for Bugs intelligence backend to diagnose root causes, explain failures, calculate confidence, and propose actionable fixes.
- **Evidence Replay / Investigation**: Step through the chronological evidence sequence (command → terminal output → detected error → source location → AI diagnosis) with interactive timeline controls (`Previous`, `Next`, `Restart`).
- **Safe & Non-Destructive**: Never automatically alters source files, never re-executes arbitrary commands, and never leaks credentials.

---

## Extension Commands

All commands are available via the VS Code Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`):

- **Ctrl+Z for Bugs: Start Terminal Monitoring** (`fusionix.startMonitoring`)
- **Ctrl+Z for Bugs: Stop Terminal Monitoring** (`fusionix.stopMonitoring`)
- **Ctrl+Z for Bugs: Show Last Bug Capsule** (`fusionix.showLastError`)
- **Ctrl+Z for Bugs: Analyze Last Bug Capsule with AI** (`fusionix.analyzeLastBug`)
- **Ctrl+Z for Bugs: Sync Last Bug Capsule** (`fusionix.syncLastBug`)
- **Ctrl+Z for Bugs: Replay Last Bug** (`fusionix.replayLastBug`)

---

## Extension Settings

This extension contributes the following configuration setting:

- `fusionix.backendUrl`: URL of the Ctrl+Z for Bugs backend service (default: `http://localhost:3000`).

---

## Requirements

- VS Code version `^1.90.0` or later.
- Ctrl+Z for Bugs backend service running (default `http://localhost:3000`).

---

## License

ISC
