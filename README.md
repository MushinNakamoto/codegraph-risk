# CodeGraph Risk Scanner – v1.0

Two commands. Zero cloud. One job: stop AI architectural debt.

```bash
# Open the web UI – explore any folder in your machine
npx @codegraph/risk@latest look

# CI mode – fail the PR if risk ≥ 70
npx @codegraph/risk@latest gate --max-risk 70
```

- **< 1 second scans**
- **Single riskScore 0–100** (0 = perfect)
- **6 structural hotspots** (God files, cycles, fan-in/out, large I/O functions, duplicate auth)
- **Works completely offline**
- **Dogfooded on itself** → risk reduced from 71 → 0

### Perfect for:
- **Tech due diligence** (investors / acquirers)
- **Blocking AI-generated spaghetti in CI**
- **Auditing any repo in 10 seconds**

---

## Try the UI right now

```bash
npx @codegraph/risk@latest look
```
→ opens localhost, pick a folder, see color-coded hotspots + export JSON.

## GitHub Action (one line)

```yaml
- name: CodeGraph Risk Gate
  run: npx @codegraph/risk@latest gate --max-risk 70
```

## Install globally (optional)

```bash
npm i -g @codegraph/risk

# then just: codegraph look   or   codegraph gate --max-risk 70
```

---

### Supported: TypeScript · JavaScript · Python · Go
**(99% of all AI-generated code in 2025)**

### No server · No account · No bullshit

[github.com/MushinNakamoto/codegraph-risk](https://github.com/MushinNakamoto/codegraph-risk)

Built because AI writes fast, but forgets how to architect.

**Try it on your worst AI-generated repo and reply with the score**
