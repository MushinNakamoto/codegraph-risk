# CodeGraph Risk Scanner - Code Structure

Complete documentation of the CodeGraph Risk Scanner project structure, architecture, and component organization.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Monorepo Structure](#monorepo-structure)
3. [Package Details](#package-details)
4. [Core Architecture](#core-architecture)
5. [Risk Scoring](#risk-scoring)
6. [Data Models](#data-models)
7. [CI Integration](#ci-integration)

---

## Project Overview

CodeGraph Risk Scanner is a **CI-first tool** that computes structural risk scores for AI-generated codebases. It's designed to catch architecture rot before it hits main.

**Technology Stack:**
- TypeScript (strict mode)
- Node.js 20 LTS
- Python 3.10+ (for Python parsing)
- pnpm workspaces
- Jest for testing

**Key Design Principles:**
- **CI-First** – Designed for CI/CD pipelines, not IDE integration
- **Deterministic** – Pure static analysis, no LLM calls
- **Fast** – <10s execution time for typical projects
- **Machine-Readable** – JSON output for automation

---

## Monorepo Structure

```
codegraph-clean/
├── packages/
│   ├── core/                 # Core analysis & risk scoring engine
│   │   ├── src/
│   │   │   ├── models.ts          # Barrel file (exports from models/)
│   │   │   ├── models/             # Split models for better modularity
│   │   │   │   ├── code.ts         # Code analysis models (AnalyzedFile, RouteDef, etc.)
│   │   │   │   └── analysis.ts     # Analysis models (Hotspot, FixPlan, RiskScore)
│   │   │   ├── config.ts          # Configuration
│   │   │   ├── filesystem.ts      # File discovery
│   │   │   ├── parsers/           # TS/JS & Python parsers
│   │   │   ├── engine/            # Analysis engine
│   │   │   │   ├── graph.ts       # Dependency graph
│   │   │   │   ├── heuristics.ts  # Hotspot detection
│   │   │   │   └── risk.ts        # Risk scoring
│   │   │   └── index.ts
│   │   └── dist/
│   │
│   ├── cli/                  # CLI (codegraph scan)
│   │   ├── src/
│   │   │   └── index.ts      # CLI orchestrator
│   │   └── dist/
│   │
│   └── action/               # GitHub Action
│       ├── src/
│       │   └── index.ts      # Action wrapper
│       └── dist/
│
├── fixtures/                 # Test fixtures (AI-generated sample repos)
│   ├── ts-express-small/
│   ├── ts-express-mid/
│   ├── py-fastapi-small/
│   └── py-fastapi-mid/
│
├── action.yml                # GitHub Action entrypoint
├── dist/                     # Compiled GitHub Action
│   └── index.js
│
├── package.json              # Root package.json (workspace config)
├── pnpm-workspace.yaml       # pnpm workspace configuration
├── tsconfig.json             # Root TypeScript configuration
├── jest.config.js            # Jest test configuration
│
└── Documentation/
    ├── README.md             # Main project documentation
    ├── CODE_STRUCTURE.md     # This file
    └── PROJECT_STATUS_REPORT.md # Project status
```

---

## Package Details

### 1. `@codegraph/core` - Core Analysis & Risk Scoring Engine

**Purpose:** IDE-agnostic analysis engine with risk scoring

**Structure:**
```
packages/core/
├── src/
│   ├── models.ts              # Barrel file (re-exports)
│   ├── models/                # Split models for modularity
│   │   ├── code.ts            # Code analysis models
│   │   └── analysis.ts        # Analysis & risk models
│   ├── config.ts              # Configuration and thresholds
│   ├── filesystem.ts          # File discovery and ignore rules
│   ├── index.ts               # Main exports
│   │
│   ├── parsers/               # Language parsers
│   │   ├── interface.ts       # Parser interface
│   │   ├── typescript.ts      # TS/JS parser (TS Compiler API)
│   │   ├── python.ts          # Python parser
│   │   └── python_helper/     # Python AST parsing helper
│   │
│   └── engine/                # Analysis engine
│       ├── graph.ts           # Dependency graph builder
│       ├── heuristics.ts      # Hotspot detection (6 types)
│       ├── risk.ts            # Risk scoring aggregation
│       ├── flow.ts            # Flow tracing (legacy)
│       ├── generator.ts       # Fix plan generator (legacy)
│       └── validator.ts       # Fix plan validator (legacy)
│
├── dist/                      # Compiled JavaScript
├── package.json
└── tsconfig.json
```

**Key Exports:**
- `walk()` - File discovery
- `TypeScriptParser` - TS/JS parser
- `PythonParser` - Python parser
- `GraphBuilder` - Dependency graph builder
- `HeuristicsEngine` - Hotspot detection
- `calculateRiskScore()` - Risk scoring
- `generateRiskReport()` - Risk report generation

**Model Organization:**
The models are split into two files to reduce fan-in:
- **`models/code.ts`**: Core code analysis types (`AnalyzedFile`, `FunctionDef`, `RouteDef`, `IOCallSite`, `Language`)
- **`models/analysis.ts`**: Analysis result types (`Hotspot`, `FixPlan`, `RiskScore`, `SignalCounts`)

**Dependencies:**
- `typescript` - TS Compiler API
- `ignore` - .gitignore parsing

---

### 2. `@codegraph/cli` - Command-Line Interface

**Purpose:** CLI tool for risk scanning

**Structure:**
```
packages/cli/
├── src/
│   └── index.ts               # CLI orchestrator (Commander.js)
├── dist/                      # Compiled JavaScript
├── package.json
└── tsconfig.json
```

**Commands:**
```bash
codegraph scan <directory> [options]

Options:
  --out <file>           Output file for JSON (default: codegraph-risk.json)
  --max-risk <number>    Fail if riskScore >= this
  --limit <number>       Maximum number of files to analyze
  --timeout <ms>         Max analysis time in ms (default: 300000)
```

**Features:**
- Risk scanning with JSON output
- Non-zero exit code on high risk
- CI-friendly output
- Timeout handling

**Dependencies:**
- `@codegraph/core` - Core engine
- `commander` - CLI framework

---

### 3. `@codegraph/action` - GitHub Action

**Purpose:** GitHub Action for PR risk scanning

**Structure:**
```
packages/action/
├── src/
│   └── index.ts          # Action wrapper code
├── dist/                  # Compiled & bundled action
├── package.json
└── tsconfig.json
```

**Usage:**
```yaml
- uses: your-org/codegraph-risk-scan@v0.1.0
  with:
    directory: .
    max-risk: 70
    out: codegraph-risk.json
```

**Features:**
- Runs on pull requests
- Fails PR if `riskScore >= max-risk`
- Generates `codegraph-risk.json`
- Sets action outputs (risk-score, risk-level, report-path)

**Dependencies:**
- `@actions/core` - GitHub Actions SDK
- `@actions/github` - GitHub API client
- `@codegraph/core` - Core engine

---

## Core Architecture

### Risk Scanning Pipeline

```
1. File Discovery
   └── filesystem.ts
       ├── Respect .gitignore
       ├── Filter .ts, .js, .py
       └── Apply maxFiles (2000) and maxDepth (5)

2. Parsing
   └── parsers/
       ├── TypeScriptParser (TS Compiler API)
       │   ├── Extract imports
       │   ├── Extract functions
       │   ├── Detect routes (Express/Nest)
       │   └── Detect I/O (axios, fetch, pg, etc.)
       │
       └── PythonParser (astroid)
           ├── Extract imports
           ├── Extract functions
           ├── Detect routes (FastAPI/Flask)
           └── Detect I/O (requests, sqlalchemy, etc.)

3. Graph Building
   └── engine/graph.ts
       ├── Build dependency graph (file-level)
       ├── Track imports → edges
       └── Calculate fan-in/fan-out

4. Hotspot Detection
   └── engine/heuristics.ts
       ├── High Fan-Out (>7)
       ├── High Fan-In (>10)
       ├── Cyclic Dependencies (Tarjan SCC)
       ├── Large Functions with I/O (>80 LOC)
       ├── God Files (>1000 LOC or >30 exports)
       └── Duplicate Auth/Session

5. Risk Scoring
   └── engine/risk.ts
       ├── Aggregate hotspot counts
       ├── Calculate riskScore (0-100)
       ├── Determine riskLevel (low/medium/high)
       └── Generate risk report

6. Output Generation
   └── CLI or Action
       ├── Write codegraph-risk.json
       ├── Print CI-friendly output
       └── Exit with appropriate code
```

### Risk Scoring Algorithm

**Input:**
- Array of `Hotspot` objects

**Process:**
1. **Count signals** – Aggregate by type (godFiles, cycles, highFanIn, highFanOut, largeFnIO, dupAuth)
2. **Calculate base score** – Weighted average of hotspot scores
3. **Apply signal multipliers** – More signals = higher risk (multiplier 1.0-2.0)
4. **Normalize** – Ensure 0–100 range

**Output:**
```typescript
{
  riskScore: 75,              // 0-100
  riskLevel: "high",          // low/medium/high
  signals: {
    godFiles: 2,
    cycles: 1,
    highFanIn: 3,
    highFanOut: 5,
    largeFnIO: 4,
    dupAuth: 0
  },
  hotspots: [...],            // Top 10 hotspots (sorted by score)
  timestamp: "2025-01-27T12:00:00Z"
}
```

**Risk Levels:**
- **Low:** 0–40
- **Medium:** 41–70
- **High:** 71–100

---

## Data Models

### Core Interfaces

**`RiskScore`**
```typescript
interface RiskScore {
  riskScore: number;        // 0-100
  riskLevel: 'low' | 'medium' | 'high';
  signals: {
    godFiles: number;
    cycles: number;
    highFanIn: number;
    highFanOut: number;
    largeFnIO: number;
    dupAuth: number;
  };
  hotspots: Hotspot[];      // Top hotspots (max 10)
  timestamp: string;
}
```

**`Hotspot`**
```typescript
interface Hotspot {
  type: 'HIGH_FAN_OUT' | 'HIGH_FAN_IN' | 'CYCLIC_DEP' | 
        'LARGE_FN_IO' | 'GOD_FILE' | 'DUP_AUTH_SESSION';
  path: string;
  line?: number;
  evidence: string;
  score: number;            // 0-100
}
```

**`AnalyzedFile`**
```typescript
interface AnalyzedFile {
  path: string;
  language: Language;
  imports: string[];
  functions: FunctionDef[];
  routes?: RouteDef[];
  ioSites?: IOCallSite[];
}
```

### Configuration

**`CodeGraphConfig`**
```typescript
interface CodeGraphConfig {
  maxFunctionLines: number;  // Default: 80
  maxFanOut: number;         // Default: 7
  maxFanIn: number;          // Default: 10
  maxFileLines: number;      // Default: 1000
  maxExports: number;        // Default: 30
  maxFiles: number;          // Default: 2000
  maxDepth: number;          // Default: 5
}
```

---

## CI Integration

### GitHub Actions

**Workflow File:** `.github/workflows/risk-scan.yml`

```yaml
name: Risk Scan

on: [pull_request]

jobs:
  risk-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - uses: ./  # Uses action.yml in repo root
        with:
          max-risk: 70
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: codegraph-risk-report
          path: codegraph-risk.json
```

**Action Manifest:** `action.yml`

```yaml
name: 'CodeGraph Risk Scanner'
description: 'Scan your codebase for structural risks'
inputs:
  directory:
    description: 'Directory to scan'
    required: false
    default: '.'
  max-risk:
    description: 'Fail if risk score exceeds this value'
    required: false
    default: '100'
  out:
    description: 'Output file path'
    required: false
    default: 'codegraph-risk.json'
outputs:
  risk-score:
    description: 'The calculated risk score (0-100)'
  risk-level:
    description: 'The risk level (low, medium, high)'
  report-path:
    description: 'Path to the generated JSON report'
runs:
  using: 'node20'
  main: 'dist/index.js'
```

### Exit Codes

- `0` – Success, risk below threshold
- `1` – Risk exceeds threshold (`riskScore >= max-risk`)
- `1` – Analysis error

---

## File Organization

### Source Files (`src/`)

**Models** (`models/`)
- `code.ts` - Core code analysis types
- `analysis.ts` - Analysis result types
- `models.ts` - Barrel file (re-exports)

**Configuration** (`config.ts`)
- Default thresholds
- Configuration interface

**Filesystem** (`filesystem.ts`)
- File discovery
- `.gitignore` handling
- File filtering

**Parsers** (`parsers/`)
- Language-specific parsing
- Route detection
- I/O detection

**Engine** (`engine/`)
- Graph building
- Heuristics
- Risk scoring

### Test Files (`__tests__/`)

**Structure:**
```
src/
├── __tests__/
│   └── heuristics.test.ts
│
└── engine/
    └── __tests__/
        ├── generator.test.ts
        ├── heuristics.test.ts
        ├── validator.test.ts
        ├── risk.test.ts
        └── ts-express-mid.golden.md
```

**Test Types:**
- Unit tests - Individual component testing
- Integration tests - Component interaction
- Risk scoring tests - Verify risk calculation
- Golden tests - Snapshot testing for generator output

---

## Build System

### Build Commands

**Root:**
```bash
pnpm install          # Install all dependencies
pnpm build            # Build all packages
pnpm build:action     # Build GitHub Action specifically
pnpm test             # Run all tests
```

**Individual Packages:**
```bash
cd packages/core
pnpm run build        # Build core package

cd packages/cli
pnpm run build        # Build CLI

cd packages/action
pnpm run build        # Build action (includes bundling)
```

### GitHub Action Build

```bash
# Build action (bundles dependencies)
cd packages/action
pnpm run build

# Action is bundled into dist/index.js
# This is referenced by action.yml
```

---

## Testing Strategy

### Test Framework

- **Jest** - Test runner and assertion library
- **ts-jest** - TypeScript support

### Test Organization

1. **Unit Tests**
   - Individual functions/classes
   - Risk scoring logic
   - Mocked dependencies

2. **Integration Tests**
   - End-to-end risk scanning
   - CLI output verification
   - JSON schema validation

3. **Fixture Tests**
   - Test on sample AI-generated repos
   - Verify risk scores are reasonable
   - Test edge cases

### Test Coverage

- ✅ **15/15 tests passing**
- ✅ Risk scoring tests verified
- ✅ Self-scan validation (Risk Score: 0)

---

## Key Design Decisions

### 1. CI-First Architecture

- No IDE dependencies
- CLI as primary interface
- GitHub Action for easy integration
- Machine-readable JSON output

### 2. Deterministic Analysis

- No LLM calls in analysis
- Pure static analysis
- Reproducible results
- Fast execution (<10s)

### 3. Risk Scoring Focus

- Single `riskScore` (0–100) as primary metric
- Clear risk levels (low/medium/high)
- Actionable hotspots list
- CI-friendly exit codes

### 4. Modular Model Structure

- Split models to reduce fan-in
- `models/code.ts` for code analysis types
- `models/analysis.ts` for analysis results
- Better dependency distribution

### 5. Clean Monorepo

- Only active packages (core, cli, action)
- Removed archived packages (vscode-extension)
- Focused on Risk Scanner product

---

## Performance Metrics

**Benchmarks:**
- P50 scan time: 0.053s
- P95 scan time: 0.526s ✅ (target: <10s)
- Self-scan (`packages/core`): ~0.5s
- Risk Score: 0 (Low) ✅

**Conclusion:** Performance targets exceeded ✅

---

## Future Extensibility

### Planned Additions

1. **Additional Languages**
   - Java
   - Go
   - Rust

2. **Risk Scoring Improvements**
   - Custom weights per signal type
   - Historical risk tracking
   - Risk trend analysis

3. **CI Integrations**
   - GitLab CI
   - Jenkins
   - CircleCI
   - Azure DevOps

4. **Reporting**
   - HTML reports
   - Slack notifications
   - Email alerts

---

**Last Updated:** 2025-01-27  
**Project Status:** ✅ Production Ready (Risk Score: 0)
