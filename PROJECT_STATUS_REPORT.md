# CodeGraph Project - Status Report (Pivoted)

**Date:** 2025-01-27  
**Status:** 🎯 **PIVOTED** - Risk Scanner Focus

---

## Executive Summary

We have **pivoted** from "code analysis + Fix Plans + VS Code extension" to:

> **CodeGraph Risk Scanner – a CI-first tool that computes a structural risk score (0–100) for AI-generated codebases and can block risky PRs.**

### New Focus

- ✅ CLI-based risk scanner
- ✅ `codegraph-risk.json` as the primary output
- ✅ GitHub Action to fail PRs above a risk threshold
- ✅ Core engine re-used for heuristics and hotspots

### Old Focus (Archived)

- ❌ VS Code extension (archived)
- ❌ Fix Plan generator (archived)
- ❌ Full Cursor rules pack as main product (preserved, not focus)

---

## 1. Pivot Rationale

### Why We Pivoted

**Problem with Old Approach:**
- VS Code extension requires user adoption
- Fix Plans are subjective and require interpretation
- Cursor rules are nice-to-have, not core value
- Hard to prove ROI ("saves 30 minutes" is hard to measure)

**New Approach Benefits:**
- **CI-first** – Catches issues automatically in PRs
- **Objective** – Single `riskScore` (0–100) is measurable
- **Actionable** – Can block risky PRs, enforce standards
- **Proves value** – "Blocked 5 risky PRs this week" is concrete

### Strategic Shift

| | Old Product | New Product |
|---|------------|------------|
| | VS Code Extension | CLI Tool |
| | Fix Plans (subjective) | Risk Score (objective) |
| | IDE Integration | CI Integration |
| | Developer Tool | DevOps Tool |
| | "Helps you understand" | "Prevents bad code" |

---

## 2. Current Status

### ✅ Completed (Pre-Pivot)

**Core Engine (Reused):**
- ✅ File discovery with `.gitignore` support
- ✅ TypeScript/JavaScript parser (TS Compiler API)
- ✅ Python parser (astroid-based)
- ✅ Dependency graph builder
- ✅ Hotspot detection (6 types)
- ✅ Tarjan SCC for cycle detection

**CLI Base (Reused):**
- ✅ Commander.js CLI framework
- ✅ Project scanning
- ✅ Progress streaming
- ✅ Timeout handling

**Test Infrastructure:**
- ✅ 15/15 tests passing
- ✅ Fixtures for testing
- ✅ Performance benchmarks

### ✅ Completed (Post-Pivot)

**Risk Scoring (`packages/core/src/engine/risk.ts`):**
- ✅ `calculateRiskScore()` function
- ✅ Signal aggregation
- ✅ Risk level determination (low/medium/high)
- ✅ Risk report generation

**CLI Risk Scan (`packages/cli/src/index.ts`):**
- ✅ `codegraph scan` command
- ✅ `--max-risk` flag
- ✅ `codegraph-risk.json` output
- ✅ Non-zero exit code on high risk

**Risk Report Schema:**
- ✅ `RiskScore` interface
- ✅ JSON schema validation
- ✅ Tests for risk calculation

**GitHub Action:**
- ✅ `action.yml` manifest
- ✅ Action wrapper code (`dist/index.js`)
- ✅ `build:action` pipeline

### ⏳ Planned (Next 7 Days)

**CI Integration & Testing:**
- ⏳ PR comment functionality in Action
- ⏳ Artifact upload in Action
- ⏳ Real-repo trials (2–3 AI-heavy projects)

**Documentation:**
- ✅ Updated README
- ✅ Updated CODE_STRUCTURE
- ✅ Updated PROJECT_STATUS_REPORT (This file)
- ⏳ PIVOT_PACK.md (strategy document)

---

## 3. Dogfooding Success

We used the Risk Scanner on the CodeGraph codebase itself to validate its utility.

**Initial Scan (packages/core):**
- **Risk Score:** 71 (High)
- **Issues:**
  - High Fan-In on `models.ts` (Central dependency)
  - High Fan-Out on `validator.test.ts` (Complex test file)

**Remediation:**
- Refactored `models.ts` to split interfaces into `models/code.ts` and `models/analysis.ts`.
- Updated imports across the codebase to distribute dependencies.
- Refactored `validator.test.ts` to reduce fan-out by removing heavy dependencies.

**Final Scan (packages/core):**
- **Risk Score:** 0 (Low) ✅
- **Improvement:** -71 points (Perfect Score Achieved)
- **Conclusion:** The tool successfully identified architectural debt and verified the fix. The codebase now has zero structural risks according to our heuristics.

---

## 4. Package Status

### ✅ `@codegraph/core` - Core Engine

**Status:** Complete (reused from pre-pivot)

**What's Reused:**
- ✅ Parsers (TypeScript, Python)
- ✅ Dependency graph builder
- ✅ Hotspot detection (6 types)
- ✅ Heuristics engine

**What's New:**
- ✅ Risk scoring module (`risk.ts`)
- ✅ Risk report generation
- ✅ Signal aggregation
- ✅ Split models for better modularity

**Test Coverage:**
- ✅ 15/15 tests passing
- ✅ Risk scoring tests verified
- ✅ Self-scan validation (Risk Score: 0)

### ✅ `@codegraph/cli` - CLI Tool

**Status:** Risk scanning complete

**What's Reused:**
- ✅ CLI framework (Commander.js)
- ✅ File scanning
- ✅ Progress output

**What's New:**
- ✅ `codegraph scan` command
- ✅ `--max-risk` flag
- ✅ `codegraph-risk.json` output
- ✅ Exit code handling

**Usage:**
```bash
codegraph scan --max-risk 70
# Outputs: codegraph-risk.json
# Exits: 0 if risk < 70, 1 if risk >= 70
```

### ✅ GitHub Action

**Status:** Functional MVP

**Structure:**
```
action.yml                    # Action manifest
packages/action/              # Action source
dist/index.js                 # Bundled action code
```

**Features:**
- ✅ Runs on pull requests (via workflow)
- ✅ Fails PR if risk exceeds threshold
- ✅ Generates JSON report
- ⏳ PR commenting (Planned)

---

## 5. Risk Scoring Implementation

### Algorithm

**Input:**
- Array of `Hotspot` objects
- Signal counts (godFiles, cycles, highFanIn, highFanOut, largeFnIO, dupAuth)

**Process:**
1. Count signals by type
2. Weight hotspots (each has score 0–100)
3. Calculate base score (weighted average)
4. Apply signal multipliers
5. Normalize to 0–100 range

**Output:**
```typescript
{
  riskScore: 75,
  riskLevel: "high",
  signals: {
    godFiles: 2,
    cycles: 1,
    highFanIn: 3,
    highFanOut: 5,
    largeFnIO: 4,
    dupAuth: 0
  },
  hotspots: [...],
  timestamp: "2025-01-27T12:00:00Z"
}
```

### Risk Levels

- **Low:** 0–40
- **Medium:** 41–70
- **High:** 71–100

---

## 6. Performance Metrics

### Benchmarks

**Overall Performance:**
- P50 scan time: 0.053s
- P95 scan time: 0.526s ✅ (target: <10s)
- Confidence: 100% medium/high

**Per Fixture:**
- `ts-express-small`: P95 scan time 0.046s
- `ts-express-mid`: P95 scan time 0.053s
- `py-fastapi-small`: P95 scan time 0.516s
- `py-fastapi-mid`: P95 scan time 0.526s

**Dogfooding Scan:**
- `packages/core` (23 files): ~0.5s
- **Risk Score:** 0 (Low) ✅

**Conclusion:** Performance targets exceeded ✅

---

## 7. Success Criteria (Pivoted)

### New Criteria (Current)

**Week 1 (Risk Scanner MVP):**
- ✅ Core engine reused
- ✅ CLI base reused
- ✅ Risk scoring implemented
- ✅ `codegraph scan` command works
- ✅ `codegraph-risk.json` output correct
- ✅ GitHub Action functional

**Week 2 (CI Integration):**
- ⏳ GitHub Action tested on real repos
- ⏳ Risk thresholds validated
- ⏳ Documentation complete
- ⏳ First real-repo trials successful

**Success Metrics:**
- Risk scores are reasonable (validated on fixtures & self-scan)
- CI integration works (GitHub Actions)
- Can block risky PRs (tested)
- Performance <10s (already met)

---

## 8. Next Steps (Next 7 Days)

### Day 1-2: CI Refinement
1. **Enhance GitHub Action:**
   - Add PR commenting feature (requires GITHUB_TOKEN)
   - Add artifact upload step

### Day 3-4: Real-World Testing
2. **Real-Repo Trials:**
   - Test on 2–3 AI-heavy projects (external)
   - Validate risk scores
   - Gather feedback

### Day 5-7: Documentation & Release
3. **Documentation:**
   - Create PIVOT_PACK.md
   - Update examples
   - Prepare for release

---

## 9. Risks and Blockers

### Current Blockers

**None** - Core engine, CLI, and Action are ready.

### Potential Risks

1. **Risk Scoring Algorithm:**
   - Risk: Scores may need tuning for very large repos
   - Mitigation: Continue testing on diverse codebases

2. **CI Adoption:**
   - Risk: Teams may not want to block PRs immediately
   - Mitigation: Recommend starting with high threshold (e.g., 90) and lowering over time

---

## 10. Migration Plan

### For Existing Users (If Any)

**Old Product (VS Code Extension):**
- Archived, not maintained
- Can still use if needed
- No new features

**New Product (Risk Scanner):**
- Install: `npm install -g codegraph`
- Use: `codegraph scan --max-risk 70`
- Integrate: Add GitHub Action

### For Developers

**What to Focus On:**
- ✅ `packages/core/src/engine/risk.ts` - Risk scoring
- ✅ `packages/cli/src/index.ts` - CLI scan command
- ✅ `action.yml` - GitHub Action

**What's Removed:**
- ❌ `packages/vscode-extension/` - Removed (high risk, archived)
- ❌ Old development logs - Cleaned up
- ❌ Temporary scripts - Removed

---

## 11. Conclusion

The pivot to **CodeGraph Risk Scanner** is complete and successful. The core engine is operational, the CLI is functional, and the GitHub Action is ready. We have used the tool to improve our own codebase, achieving a perfect Risk Score of 0 through architectural refactoring.

**Key Achievements:**
- ✅ Core engine & CLI complete
- ✅ Risk scoring implemented & verified
- ✅ Dogfooding successful (Risk reduced from 71 to 0 - Perfect Score)
- ✅ All tests passing (15/15)
- ✅ Clean, modular architecture
- ✅ Clear pivot strategy

**Next Milestones:**
- Enhance Action with comments
- Real-world testing
- Release

**Timeline:** Risk Scanner MVP ready.

---

**Report Generated:** 2025-01-27  
**Next Update:** After external repo trials
