# CodeGraph Fix Plan

**Confidence:** medium

### Flow
```
[Route] USE /api (/home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/index.ts:6)
```

### Top 3 Hotspots
1. **/home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/services.ts -> /home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/controllers.ts** — Cyclic dependency detected among 2 files.

### Minimal Steps to Remediate
Break the cycle involving /home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/services.ts -> /home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/controllers.ts. Consider using dependency inversion or extracting shared logic to a new module.

---

### AI-Ready Prompts

**1. Explain the Issues**
```
Given the flow "[Route] USE /api (/home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/index.ts:6)" and the following hotspots, explain the primary issues and the risks they pose:

1. **/home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/services.ts -> /home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/controllers.ts** — Cyclic dependency detected among 2 files.
```

**2. Propose Refactoring**
```
Based on the analysis, propose a minimal set of refactoring diffs to address these steps. Prioritize safety and avoid changing public interfaces:

Break the cycle involving /home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/services.ts -> /home/emanu/serenityproject/codegraph-clean/fixtures/ts-express-mid/controllers.ts. Consider using dependency inversion or extracting shared logic to a new module.
```
