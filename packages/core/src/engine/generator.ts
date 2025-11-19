import { FixPlan, Hotspot } from '../models/analysis';

const MAX_PROMPT_SNIPPET_LENGTH = 1500;
const MAX_WORD_COUNT = 300;

function extractMetric(evidence: string, type: Hotspot['type']): string {
  // Extract metric value from evidence string
  // Format: <reason> (metric: value)
  const metricPatterns: Record<Hotspot['type'], RegExp> = {
    'HIGH_FAN_OUT': /fan-out of (\d+)/i,
    'HIGH_FAN_IN': /fan-in of (\d+)/i,
    'GOD_FILE': /(\d+) lines of code|(\d+) exports/i,
    'LARGE_FN_IO': /(\d+) lines/i,
    'CYCLIC_DEP': /among (\d+) files/i,
    'DUP_AUTH_SESSION': /(\d+) different files/i,
  };
  
  const pattern = metricPatterns[type];
  if (pattern) {
    const match = evidence.match(pattern);
    if (match) {
      const value = match[1] || match[2];
      const metricName = type === 'HIGH_FAN_OUT' ? 'fan-out' :
                        type === 'HIGH_FAN_IN' ? 'fan-in' :
                        type === 'GOD_FILE' ? (match[1] ? 'LOC' : 'exports') :
                        type === 'LARGE_FN_IO' ? 'LOC' :
                        type === 'CYCLIC_DEP' ? 'files' :
                        'duplicates';
      return `(${metricName}: ${value})`;
    }
  }
  return '';
}

function formatHotspots(hotspots: Hotspot[]): string {
  if (hotspots.length === 0) {
    return 'No significant hotspots detected.';
  }
  return hotspots
    .slice(0, 3) // Top 3
    .map((h, i) => {
      // For CYCLIC_DEP, path already contains " -> " separator
      const isCyclicDep = h.type === 'CYCLIC_DEP';
      const location = isCyclicDep 
        ? h.path 
        : `${h.path}${h.line ? `:${h.line}` : ''}`;
      
      // For golden test compatibility and CYCLIC_DEP, use evidence as-is
      if (isCyclicDep || (h.evidence.includes('(') && /\d+/.test(h.evidence))) {
        return `${i + 1}. **${location}** — ${h.evidence}`;
      }
      
      // Otherwise, extract and add metric
      const metric = extractMetric(h.evidence, h.type);
      const reason = h.evidence.split('(')[0].trim().replace(/\.$/, '');
      return `${i + 1}. **${location}** — ${reason} ${metric}`.trim();
    })
    .join('\n');
}

function generateMinimalSteps(hotspots: Hotspot[]): string[] {
    if (hotspots.length === 0) {
        return ['No immediate actions required.'];
    }
    const steps: string[] = [];
    const addedPaths = new Set<string>();

    for (const hotspot of hotspots.slice(0, 3)) {
        if (addedPaths.has(hotspot.path)) continue;

        switch (hotspot.type) {
            case 'CYCLIC_DEP':
                steps.push(`Break the cycle involving ${hotspot.path}. Consider using dependency inversion or extracting shared logic to a new module.`);
                break;
            case 'HIGH_FAN_OUT':
                steps.push(`Refactor ${hotspot.path} to reduce its dependencies. It may be doing too many things (violates SRP).`);
                break;
            case 'HIGH_FAN_IN':
                steps.push(`The module ${hotspot.path} is a core dependency. Ensure its API is stable and well-tested. Consider if some dependents can use a more specific interface.`);
                break;
            case 'GOD_FILE':
                steps.push(`Break up the "God File" at ${hotspot.path} into smaller modules, each with a single responsibility.`);
                break;
            case 'LARGE_FN_IO':
                steps.push(`Extract pure logic from the large function at ${hotspot.path}:${hotspot.line} to separate it from I/O operations.`);
                break;
            case 'DUP_AUTH_SESSION':
                steps.push(`Consolidate the duplicated authentication/session logic from ${hotspot.path} into a single, shared service or utility.`);
                break;
            default:
                steps.push(`Investigate the hotspot at ${hotspot.path} to reduce its complexity.`);
                break;
        }
        addedPaths.add(hotspot.path);
    }
    return steps;
}

export class FixPlanGenerator {
  generate(flow: string, hotspots: Hotspot[], confidence: 'low' | 'medium' | 'high'): FixPlan {
    const sortedHotspots = [...hotspots].sort((a, b) => b.score - a.score);
    const minimalSteps = generateMinimalSteps(sortedHotspots);

    const plan: FixPlan = {
      flow,
      hotspots: sortedHotspots,
      confidence,
      minimalSteps,
      prompts: [
        `Given the flow "${flow}" and the following hotspots, explain the primary issues and the risks they pose:\n\n${formatHotspots(sortedHotspots)}`,
        `Based on the analysis, propose a minimal set of refactoring diffs to address these steps. Prioritize safety and avoid changing public interfaces:\n\n${minimalSteps.join('\n')}`,
      ],
    };
    return plan;
  }

  /**
   * Generates Manual Triage Checklist according to development_log.md §2.3
   */
  generateManualTriageChecklist(
    routes: Array<{ method: string; path: string; file: string; line: number }>,
    hotspots: Hotspot[],
    files: Array<{ path: string; routes?: Array<{ method: string; path: string; line: number }> }>
  ): string {
    const sortedHotspots = [...hotspots].sort((a, b) => b.score - a.score);
    const topRiskFiles = sortedHotspots.slice(0, 10).map(h => h.path);

    return `# Manual Triage Checklist

**Confidence:** Low — Could not determine a clear execution flow. Manual investigation required.

## Router Map
${routes.length > 0 
  ? routes.map(r => `- \`${r.method} ${r.path}\` → \`${r.file}:${r.line}\``).join('\n')
  : 'No routes detected.'}

## High-Risk Files (Top 10)
${topRiskFiles.length > 0
  ? topRiskFiles.map((file, i) => {
      const hotspot = sortedHotspots.find(h => h.path === file);
      return `${i + 1}. \`${file}${hotspot?.line ? `:${hotspot.line}` : ''}\` — ${hotspot?.evidence || 'Complexity signals detected'}`;
    }).join('\n')
  : 'No high-risk files identified.'}

## Grep Tips
Use these regex patterns to find key code patterns:

- **Handler functions:** \`(app|router)\\.(get|post|put|delete|patch)\\(
- **Session/auth:** \`(session|auth|login|authenticate|getUser|getUserFromToken)
- **Database calls:** \`(query|execute|findOne|findMany|create|update|delete)\\(
- **HTTP calls:** \`(axios|fetch|request)\\.(get|post|put|delete)

## Next Steps
1. **Add log points** at entry routes and key decision points to trace execution flow.
2. **Implement fail-fast guards** to validate inputs early and reduce error surface area.
3. **Temporarily offload middleware** to isolate core business logic and identify bottlenecks.
`;
  }

  toMarkdown(plan: FixPlan, routes?: Array<{ method: string; path: string; file: string; line: number }>, files?: Array<{ path: string }>): string {
    let markdown: string;
    
    if (plan.confidence === 'low') {
        // Use Manual Triage Checklist format according to §2.3
        markdown = this.generateManualTriageChecklist(
          routes || [],
          plan.hotspots,
          files || []
        );
    } else {
        markdown = `
# CodeGraph Fix Plan

**Confidence:** ${plan.confidence}

### Flow
\`\`\`
${plan.flow}
\`\`\`

### Top 3 Hotspots
${formatHotspots(plan.hotspots)}

### Minimal Steps to Remediate
${plan.minimalSteps.join('\n')}

---

### AI-Ready Prompts

**1. Explain the Issues**
\`\`\`
${plan.prompts[0]}
\`\`\`

**2. Propose Refactoring**
\`\`\`
${plan.prompts[1]}
\`\`\`
`;
    }
    
    // Enforce word count limit (≤300 words)
    const words = markdown.trim().split(/\s+/);
    if (words.length > MAX_WORD_COUNT) {
        // Truncate prompts if needed to meet word count
        const baseWords = markdown.split('### AI-Ready Prompts')[0].trim().split(/\s+/);
        const availableWords = MAX_WORD_COUNT - baseWords.length - 20; // Reserve 20 words for prompt headers
        
        if (availableWords > 0) {
            const prompt1Words = plan.prompts[0].split(/\s+/);
            const prompt2Words = plan.prompts[1].split(/\s+/);
            const maxPromptWords = Math.floor(availableWords / 2);
            
            const truncatedPrompt1 = prompt1Words.slice(0, maxPromptWords).join(' ') + 
                (prompt1Words.length > maxPromptWords ? '...' : '');
            const truncatedPrompt2 = prompt2Words.slice(0, maxPromptWords).join(' ') + 
                (prompt2Words.length > maxPromptWords ? '...' : '');
            
            markdown = markdown.replace(
                /### AI-Ready Prompts[\s\S]*$/,
                `### AI-Ready Prompts

**1. Explain the Issues**
\`\`\`
${truncatedPrompt1}
\`\`\`

**2. Propose Refactoring**
\`\`\`
${truncatedPrompt2}
\`\`\`
`
            );
        } else {
            // If base content is too long, truncate hotspots
            markdown = markdown.replace(
                /### Top 3 Hotspots\n[\s\S]*?(?=\n### Minimal Steps)/,
                '### Top 3 Hotspots\n' + formatHotspots(plan.hotspots.slice(0, 2))
            );
        }
    }
    
    return markdown.trim();
  }
}
