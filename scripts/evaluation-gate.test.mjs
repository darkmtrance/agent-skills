import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareBlockers, selectGateFindings } from './evaluation-gate.mjs';

const finding = (category, severity, message, occurrences = 1) => ({ category, severity, message, occurrences });
const validator = (source) => ({ source, severity: 'critical', message: `El validador crítico "${source}" falló.` });

function report(findings, failed = []) {
  const blockers = findings
    .filter((f) => f.severity === 'critical' || f.severity === 'high')
    .map((f) => ({ source: f.category, severity: f.severity, message: f.message }));
  return {
    gateFindings: selectGateFindings(findings),
    tier1: {
      checks: failed.map((name) => ({ name, status: 'failed' })),
      criticalBlockers: [...failed.map(validator), ...blockers],
    },
  };
}
const sources = (list) => list.map((b) => b.source);

test('un hallazgo que ya estaba en la base no bloquea', () => {
  const r = report([finding('SECURITY', 'high', '.env')], ['Security Scan']);
  const { fresh, known } = compareBlockers(r, structuredClone(r));
  assert.deepEqual(fresh, []);
  assert.equal(known.length, 2);
});

test('un hallazgo nuevo bloquea aunque el validador ya fallara', () => {
  const base = report([finding('SECURITY', 'high', '.env')], ['Security Scan']);
  const head = report([finding('SECURITY', 'high', '.env'), finding('SECURITY', 'critical', 'exec')], ['Security Scan']);
  assert.deepEqual(compareBlockers(head, base).fresh.map((b) => b.message), ['exec']);
});

test('más apariciones de un hallazgo conocido bloquean; menos, no', () => {
  const one = report([finding('SECURITY', 'high', '.env', 1)]);
  const three = report([finding('SECURITY', 'high', '.env', 3)]);
  assert.equal(compareBlockers(three, one).fresh[0].note, '1 → 3 apariciones');
  assert.deepEqual(compareBlockers(one, three).fresh, []);
});

test('un hallazgo que sube de severidad bloquea', () => {
  const base = report([finding('SECURITY', 'medium', 'x')]);
  const head = report([finding('SECURITY', 'high', 'x')]);
  assert.equal(compareBlockers(head, base).fresh.length, 1);
});

test('un validador que empieza a fallar bloquea', () => {
  assert.deepEqual(sources(compareBlockers(report([], ['Secrets Detection']), report([])).fresh), ['Secrets Detection']);
});

test('un validador que ya fallaba bloquea si ahora falla por un hallazgo medio nuevo', () => {
  const base = report([finding('CODE_RISK', 'medium', 'a')], ['Code Risk Analysis']);
  const head = report([finding('CODE_RISK', 'medium', 'b')], ['Code Risk Analysis']);
  assert.match(compareBlockers(head, base).fresh[0].note, /causa nueva: b/);
  assert.deepEqual(compareBlockers(base, base).fresh, []);
});

test('sin base comparable, todo cuenta como nuevo', () => {
  const head = report([finding('SCHEMA', 'high', 'x')]);
  assert.equal(compareBlockers(head, undefined).fresh.length, 1);
  assert.equal(compareBlockers(head, { tier1: { checks: [] } }).fresh.length, 1);
});
