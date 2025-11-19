# CodeGraph Web UI

Simple web interface for CodeGraph Risk Scanner.

## Quick Start

1. **Install dependencies:**
```bash
cd ~/serenityproject/codegraph-clean
pnpm install
```

2. **Build the web UI:**
```bash
pnpm build
```

3. **Start the server:**
```bash
pnpm ui
```

4. **Open your browser:**
Navigate to `http://localhost:3000`

## Usage

1. Enter the directory path you want to scan (e.g., `/mnt/c/Users/emanu/Documents/CodeGraphCLI/src`)
2. Click "Scan Directory"
3. View the results:
   - Risk Score (0-100)
   - Risk Level (Low/Medium/High)
   - Files scanned
   - Hotspots found
   - Risk signals breakdown
   - Top hotspots list

## Example Paths

- **WSL paths:** `/mnt/c/Users/emanu/Documents/CodeGraphCLI/src`
- **Linux paths:** `/home/user/project/src`
- **Relative paths:** `./src` (relative to where server is running)

## Development

Run in development mode with auto-reload:
```bash
pnpm ui:dev
```

