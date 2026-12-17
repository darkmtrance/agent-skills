#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const EVALUATIONS_DIR = join(ROOT, 'evaluations');

function parseArgs(argv) {
  const opts = { skill: null, tier: null, inputDir: null, model: null, agent: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--skill') opts.skill = argv[++i];
    else if (arg === '--tier') opts.tier = argv[++i];
    else if (arg === '--input-dir') opts.inputDir = argv[++i];
    else if (arg === '--model') opts.model = argv[++i];
    else if (arg === '--agent') opts.agent = argv[++i];
    else throw new Error(`Opción desconocida: ${arg}`);
  }
  if (!opts.skill || !opts.tier || !opts.inputDir) {
    throw new Error(
      'Uso: node scripts/save-deep-eval.mjs --skill <nombre> --tier <tier2|tier3> --input-dir <dir> [--agent <agente>] [--model <modelo>]'
    );
  }
  if (!['tier2', 'tier3'].includes(opts.tier)) {
    throw new Error(`--tier debe ser "tier2" o "tier3" (recibido: "${opts.tier}")`);
  }
  return opts;
}

function findFirstJson(dir, preferredNames) {
  if (!existsSync(dir)) return null;
  for (const name of preferredNames) {
    const direct = join(dir, name);
    if (existsSync(direct)) return direct;
  }
  const queue = [dir];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      const full = join(cur, entry.name);
      if (entry.isDirectory()) {
        queue.push(full);
      } else if (entry.isFile() && preferredNames.includes(entry.name)) {
        return full;
      }
    }
  }
  return null;
}

function parseTier2(inputDir, opts) {
  const jsonPath = findFirstJson(inputDir, [
    'skillevaluator-tier2.json',
    'tier2.json',
    'report.json',
  ]);
  if (!jsonPath) {
    throw new Error(`No se encontró reporte JSON de Tier 2 en ${inputDir}`);
  }
  const raw = JSON.parse(readFileSync(jsonPath, 'utf8'));
  const groups = Array.isArray(raw.finding_groups) ? raw.finding_groups : [];

  return {
    evaluatedAt: String(raw.generated_at || new Date().toISOString()),
    status: raw.overall_passed ? 'pass' : 'warn',
    model: opts.model || null,
    overlapFindings: groups.length,
    summary:
      groups.length === 0
        ? 'Sin redundancias ni solapamientos semánticos detectados.'
        : `${groups.length} hallazgo(s) de solapamiento o redundancia semántica.`,
    highlights: groups.slice(0, 10).map((g) => ({
      severity: String(g.severity || 'info').toLowerCase(),
      message: String(g.message || ''),
      suggestion: g.suggestion ? String(g.suggestion) : undefined,
    })),
  };
}

function parseTier3(inputDir, opts) {
  const jsonPath = findFirstJson(inputDir, ['result.json', 'skillevaluator-tier3.json', 'summary.json']);
  if (!jsonPath) {
    throw new Error(`No se encontró result.json de Tier 3 en ${inputDir}`);
  }
  const raw = JSON.parse(readFileSync(jsonPath, 'utf8'));

  const sufficiency =
    raw.dataset_sufficiency?.status ||
    raw.sufficiency ||
    (raw.provisional ? 'provisional' : 'unknown');

  const withSkillRate =
    typeof raw.with_skill_pass_rate === 'number'
      ? raw.with_skill_pass_rate
      : typeof raw.metrics?.with_skill_pass_rate === 'number'
        ? raw.metrics.with_skill_pass_rate
        : null;

  const baselineRate =
    typeof raw.baseline_pass_rate === 'number'
      ? raw.baseline_pass_rate
      : typeof raw.metrics?.baseline_pass_rate === 'number'
        ? raw.metrics.baseline_pass_rate
        : null;

  const skillLift =
    typeof raw.skill_lift === 'number'
      ? raw.skill_lift
      : withSkillRate !== null && baselineRate !== null
        ? Math.round((withSkillRate - baselineRate) * 1000) / 1000
        : null;

  return {
    evaluatedAt: String(raw.generated_at || raw.timestamp || new Date().toISOString()),
    agent: opts.agent || raw.agent || null,
    model: opts.model || raw.model || null,
    sufficiency: String(sufficiency),
    withSkillRate,
    baselineRate,
    skillLift,
    casesEvaluated: Number(raw.dataset_sufficiency?.total_cases ?? raw.total_cases ?? 0) || null,
    summary:
      skillLift !== null
        ? `Skill Lift medido: ${skillLift >= 0 ? '+' : ''}${Math.round(skillLift * 100)}% (${sufficiency}).`
        : `Evaluación Tier 3 completada (${sufficiency}).`,
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const targetPath = join(EVALUATIONS_DIR, opts.skill, 'deep.json');
  mkdirSync(dirname(targetPath), { recursive: true });

  const existing = existsSync(targetPath)
    ? JSON.parse(readFileSync(targetPath, 'utf8'))
    : { schemaVersion: 1, skill: opts.skill, tool: 'NVIDIA/SkillEvaluator' };

  if (opts.tier === 'tier2') {
    existing.tier2 = parseTier2(opts.inputDir, opts);
  } else {
    existing.tier3 = parseTier3(opts.inputDir, opts);
  }
  existing.updatedAt = new Date().toISOString();

  writeFileSync(targetPath, JSON.stringify(existing, null, 2) + '\n', 'utf8');
  console.log(`Snapshot ${opts.tier} guardado en ${targetPath}`);
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
