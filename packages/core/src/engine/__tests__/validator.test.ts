// packages/core/src/engine/__tests__/validator.test.ts
import { validateFixPlan } from '../validator';
import { FixPlan } from '../../models/analysis';

// Helper to create a valid plan for testing
function createValidPlan(): { plan: FixPlan; markdown: string } {
  const plan: FixPlan = {
    flow: 'test flow',
    hotspots: [],
    minimalSteps: ['step 1', 'step 2'],
    prompts: ['prompt 1', 'prompt 2'],
    confidence: 'medium',
  };

  const markdown = `
# CodeGraph Fix Plan

**Confidence:** medium

### Flow
\`\`\`
test flow
\`\`\`

### Top 3 Hotspots
No significant hotspots detected.

### Minimal Steps to Remediate
step 1
step 2

---

### AI-Ready Prompts

**1. Explain the Issues**
\`\`\`
prompt 1
\`\`\`

**2. Propose Refactoring**
\`\`\`
prompt 2
\`\`\`
`;

  return { plan, markdown };
}

describe('Fix Plan Validator', () => {
  it('should validate a correct fix plan', async () => {
    const { plan, markdown } = createValidPlan();

    // Validate
    const result = validateFixPlan(plan, markdown);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should detect word count violations', () => {
    const plan: FixPlan = {
      flow: 'test flow',
      hotspots: [],
      minimalSteps: ['step 1', 'step 2'],
      prompts: ['prompt 1', 'prompt 2'],
      confidence: 'medium',
    };

    // Create a markdown with >300 words
    const longText = 'word '.repeat(350);
    const markdown = `# Fix Plan\n${longText}`;

    const result = validateFixPlan(plan, markdown);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('Word count'))).toBe(true);
  });

  it('should detect missing sections', () => {
    const plan: FixPlan = {
      flow: 'test flow',
      hotspots: [],
      minimalSteps: ['step 1'],
      prompts: ['prompt 1', 'prompt 2'],
      confidence: 'medium',
    };

    const markdown = '# Fix Plan\nSome content';
    const result = validateFixPlan(plan, markdown);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('section'))).toBe(true);
  });

  it('should detect missing prompts', () => {
    const plan: FixPlan = {
      flow: 'test flow',
      hotspots: [],
      minimalSteps: ['step 1'],
      prompts: ['only one prompt'],
      confidence: 'medium',
    };

    const markdown = `# Fix Plan
### Flow
\`\`\`
test flow
\`\`\`
### Top 3 Hotspots
### Minimal Steps to Remediate
### AI-Ready Prompts
`;
    const result = validateFixPlan(plan, markdown);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('prompts'))).toBe(true);
  });

  it('should validate low confidence plans correctly', () => {
    const plan: FixPlan = {
      flow: 'test flow',
      hotspots: [{ type: 'HIGH_FAN_OUT', path: 'file.ts', evidence: 'test', score: 50 }],
      minimalSteps: [],
      prompts: [],
      confidence: 'low',
    };

    const markdown = `# CodeGraph Analysis (Low Confidence)
**High-Risk Files (based on complexity signals):**
- \`file.ts\` (test)

**Next Steps:**
1. Manual step
`;
    const result = validateFixPlan(plan, markdown);
    expect(result.valid).toBe(true);
  });
});

