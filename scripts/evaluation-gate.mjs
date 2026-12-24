// Decide qué bloqueos de un skill son nuevos respecto a una evaluación base (normalmente, main).

const VALIDATOR_CATEGORY = {
  'Schema & Repository Governance': 'SCHEMA',
  'Security Scan': 'SECURITY',
  'Secrets Detection': 'SECRETS',
  'Code Risk Analysis': 'CODE_RISK',
  'Unicode Smuggling Detection': 'UNICODE',
};
const GATE_SEVERITIES = new Set(['critical', 'high', 'medium']);
const GATE_CATEGORIES = new Set(Object.values(VALIDATOR_CATEGORY));

const keyOf = (category, severity, message) => JSON.stringify([category, severity, message]);

/** Hallazgos que se guardan completos en el reporte para poder compararlos después. */
export function selectGateFindings(findings) {
  return findings
    .filter((f) => f.severity === 'critical' || (GATE_CATEGORIES.has(f.category) && GATE_SEVERITIES.has(f.severity)))
    .map(({ category, severity, message, occurrences }) => ({ category, severity, message, occurrences }));
}

function countByKey(findings) {
  const counts = new Map();
  for (const f of findings) {
    const key = keyOf(f.category, f.severity, f.message);
    counts.set(key, (counts.get(key) ?? 0) + f.occurrences);
  }
  return counts;
}

/**
 * Separa los bloqueos de `head` en nuevos y ya existentes en `base`.
 * Sin una base comparable, todos cuentan como nuevos.
 */
export function compareBlockers(head, base) {
  const blockers = head.tier1.criticalBlockers;
  if (!base?.tier1 || !Array.isArray(base.gateFindings)) {
    return { fresh: blockers, known: [] };
  }

  const headCounts = countByKey(head.gateFindings);
  const baseCounts = countByKey(base.gateFindings);
  const baseFailed = new Set(base.tier1.checks.filter((c) => c.status === 'failed').map((c) => c.name));
  const fresh = [];
  const known = [];

  for (const b of blockers) {
    const category = VALIDATOR_CATEGORY[b.source];
    if (!category) {
      const key = keyOf(b.source, b.severity, b.message);
      const before = baseCounts.get(key) ?? 0;
      const now = headCounts.get(key) ?? 1;
      if (now <= before) known.push(b);
      else fresh.push(before === 0 ? b : { ...b, note: `${before} → ${now} apariciones` });
      continue;
    }

    if (!baseFailed.has(b.source)) {
      fresh.push(b);
      continue;
    }

    // El validador ya fallaba. Si lo explica un hallazgo alto o crítico, ese hallazgo ya se
    // compara por separado. Si no, la causa puede ser un hallazgo medio que hay que mirar aquí.
    const own = head.gateFindings.filter((f) => f.category === category);
    const explained = own.some((f) => f.severity !== 'medium');
    const added = explained
      ? []
      : own.filter((f) => {
          const key = keyOf(f.category, f.severity, f.message);
          return headCounts.get(key) > (baseCounts.get(key) ?? 0);
        });
    if (added.length > 0) fresh.push({ ...b, note: `causa nueva: ${added.map((f) => f.message).join('; ')}` });
    else known.push(b);
  }
  return { fresh, known };
}
