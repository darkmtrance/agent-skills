#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SKILLS_DIR = join(ROOT, 'skills');
const DEFAULT_OUT_DIR = join(ROOT, 'site', '.eval-reports');
const COMMENT_MARKER = '<!-- skill-evaluator-report -->';

const CRITICAL_VALIDATORS = new Set([
  'Schema & Repository Governance',
  'Security Scan',
  'Secrets Detection',
  'Code Risk Analysis',
  'Unicode Smuggling Detection',
]);

const CRITICAL_CATEGORIES = new Set(['SECURITY', 'SECRETS', 'SCHEMA', 'CODE_RISK', 'UNICODE']);
const SEVERITY_RANK = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

function parseArgs(argv) {
  const opts = {
    outDir: DEFAULT_OUT_DIR,
    summaryFile: null,
    gate: 'none',
    timeoutMs: 90_000,
    help: false,
    skills: [],
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out-dir') {
      opts.outDir = resolve(ROOT, argv[++i] || '');
    } else if (arg === '--summary-file') {
      opts.summaryFile = argv[++i];
      if (!opts.summaryFile) throw new Error('--summary-file requiere una ruta');
    } else if (arg === '--gate') {
      opts.gate = argv[++i] || '';
      if (!['none', 'critical'].includes(opts.gate)) {
        throw new Error(`--gate debe ser "none" o "critical" (recibido: "${opts.gate}")`);
      }
    } else if (arg === '--timeout-ms') {
      opts.timeoutMs = Number(argv[++i]);
      if (!Number.isFinite(opts.timeoutMs) || opts.timeoutMs < 10_000) {
        throw new Error('--timeout-ms debe ser un número >= 10000');
      }
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`Opción desconocida: ${arg}`);
    } else {
      opts.skills.push(arg);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`Uso: node scripts/evaluate-skills.mjs [opciones] [skill...]

Ejecuta NVIDIA SkillEvaluator (Tier 1, sin LLM) sobre los skills en skills/<nombre>/
y genera reportes JSON normalizados fuera de skills/ para el catálogo Astro y CI.

Opciones:
  --out-dir <ruta>         Directorio de salida (por defecto: site/.eval-reports)
  --summary-file <ruta>    Escribe un resumen en Markdown (útil para PRs / Step Summary)
  --gate <none|critical>   Política de código de salida:
                           - none (por defecto): siempre sale 0 si la ejecución completa
                           - critical: sale 1 solo si hay fallos críticos de seguridad/secretos/esquema
  -h, --help               Muestra esta ayuda`);
}

function listAllSkills() {
  if (!existsSync(SKILLS_DIR)) return [];
  return readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(SKILLS_DIR, d.name, 'SKILL.md')))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));
}

function resolveRunner() {
  const direct = spawnSync('skillevaluator', ['--version'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (direct.status === 0) {
    return { cmd: 'skillevaluator', baseArgs: [] };
  }

  const uvx = spawnSync('uvx', ['--version'], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (uvx.status === 0) {
    return { cmd: 'uvx', baseArgs: ['skillevaluator'] };
  }

  throw new Error(
    'No se encontró "skillevaluator" ni "uvx" en el PATH. Instala uv (https://docs.astral.sh/uv/) o ejecuta "pip install skillevaluator".'
  );
}

function normalizeSeverity(sev) {
  const s = String(sev || 'info').toLowerCase();
  return s in SEVERITY_RANK ? s : 'info';
}

function extractHarnesses(raw) {
  const compat = raw.harness_compatibility;
  if (!compat || typeof compat !== 'object') return [];
  const firstEntry = Object.values(compat).find((v) => Array.isArray(v));
  if (!Array.isArray(firstEntry)) return [];

  return firstEntry.map((h) => ({
    id: String(h.harness || ''),
    name: String(h.display_name || h.harness || ''),
    status: String(h.status || 'unknown'),
  }));
}

function normalizeTier1Report(skillName, raw) {
  const quality = Array.isArray(raw.quality_summary) ? raw.quality_summary[0] : null;
  const checks = Array.isArray(raw.results)
    ? raw.results.map((r) => ({
        name: String(r.validator || 'Unknown'),
        status: String(r.status || (r.passed ? 'passed' : 'failed')),
        passed: Boolean(r.passed),
        skipped: Boolean(r.skipped),
        incompleteScans: Array.isArray(r.incomplete_scans) ? r.incomplete_scans : [],
      }))
    : [];

  const groups = Array.isArray(raw.finding_groups) ? raw.finding_groups : [];
  const normalizedFindings = groups
    .map((g) => ({
      id: String(g.finding_id || ''),
      severity: normalizeSeverity(g.severity),
      category: String(g.category || 'GENERAL').toUpperCase(),
      check: String(g.check_name || ''),
      message: String(g.message || ''),
      suggestion: g.suggestion ? String(g.suggestion) : undefined,
      occurrences: Number(g.occurrence_count || 1),
    }))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);

  const severityCounts = {
    critical: Number(raw.finding_counts?.unique_by_severity?.critical ?? raw.severity_counts?.critical ?? 0),
    high: Number(raw.finding_counts?.unique_by_severity?.high ?? raw.severity_counts?.high ?? 0),
    medium: Number(raw.finding_counts?.unique_by_severity?.medium ?? raw.severity_counts?.medium ?? 0),
    low: Number(raw.finding_counts?.unique_by_severity?.low ?? raw.severity_counts?.low ?? 0),
    info: Number(raw.finding_counts?.unique_by_severity?.info ?? 0),
  };

  const criticalBlockers = [];

  for (const check of checks) {
    if (CRITICAL_VALIDATORS.has(check.name) && check.status === 'failed') {
      criticalBlockers.push({
        source: check.name,
        severity: 'critical',
        message: `El validador crítico "${check.name}" falló.`,
      });
    }
  }

  for (const f of normalizedFindings) {
    if (
      (f.severity === 'critical' || (f.severity === 'high' && CRITICAL_CATEGORIES.has(f.category))) &&
      !criticalBlockers.some((b) => b.message === f.message)
    ) {
      criticalBlockers.push({
        source: f.category,
        severity: f.severity,
        message: f.message,
      });
    }
  }

  const score = typeof quality?.overall_score === 'number' ? Math.round(quality.overall_score * 10) / 10 : null;
  const incompleteScans = Array.isArray(raw.incomplete_scans) ? raw.incomplete_scans : [];

  let status = 'pass';
  if (criticalBlockers.length > 0) {
    status = 'fail';
  } else if (
    !raw.overall_passed ||
    incompleteScans.length > 0 ||
    (score !== null && score < 70) ||
    severityCounts.high > 0 ||
    severityCounts.medium > 0
  ) {
    status = 'warn';
  }

  const dims = quality?.dimensions || {};
  const dimensions =
    quality?.dimensions
      ? {
          correctness: Number(dims.correctness?.score ?? 0),
          discoverability: Number(dims.discoverability?.score ?? 0),
          reliability: Number(dims.reliability?.score ?? 0),
          efficiency: Number(dims.efficiency?.score ?? 0),
        }
      : null;

  // Keep actionable findings (exclude noisy info-level harness advisories from main list)
  const actionableFindings = normalizedFindings.filter(
    (f) => !(f.severity === 'info' && f.category === 'HARNESS')
  );

  return {
    schemaVersion: 1,
    skill: skillName,
    tool: 'NVIDIA/SkillEvaluator',
    toolVersion: String(raw.version || 'unknown'),
    generatedAt: String(raw.generated_at || new Date().toISOString()),
    tier1: {
      status,
      rawStatus: String(raw.overall_status || 'unknown'),
      overallPassed: Boolean(raw.overall_passed),
      incompleteScans,
      score,
      grade: quality?.grade ? String(quality.grade) : null,
      skillType: quality?.skill_type ? String(quality.skill_type) : null,
      estimatedTokens:
        typeof quality?.metrics?.estimated_tokens === 'number'
          ? quality.metrics.estimated_tokens
          : null,
      recommendedMaxTokens:
        typeof quality?.metrics?.recommended_max_tokens === 'number'
          ? quality.metrics.recommended_max_tokens
          : null,
      dimensions,
      checks,
      severityCounts,
      criticalBlockers,
      harnesses: extractHarnesses(raw),
      findings: actionableFindings.slice(0, 50),
      totalFindings: normalizedFindings.length,
    },
  };
}

function runTier1Command(runner, skillDir, reportOutDir, timeoutMs, extraArgs = []) {
  const args = [
    ...runner.baseArgs,
    'tier1',
    skillDir,
    '--no-llm',
    ...extraArgs,
    '-r',
    'json',
    '-o',
    reportOutDir,
  ];

  return spawnSync(runner.cmd, args, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 32 * 1024 * 1024,
    shell: process.platform === 'win32',
  });
}

function evaluateOne(runner, skillName, tmpBase, timeoutMs) {
  const skillDir = join(SKILLS_DIR, skillName);
  if (!existsSync(join(skillDir, 'SKILL.md'))) {
    throw new Error(`No existe skills/${skillName}/SKILL.md`);
  }

  const reportOutDir = join(tmpBase, skillName);
  mkdirSync(reportOutDir, { recursive: true });

  let proc = runTier1Command(runner, skillDir, reportOutDir, timeoutMs);
  let securityTimedOut = false;

  const jsonPath = join(reportOutDir, 'skillevaluator-tier1.json');
  if (!existsSync(jsonPath) && (proc.error?.code === 'ETIMEDOUT' || proc.signal === 'SIGTERM')) {
    console.warn(
      `  [timeout] ${skillName} excedió ${Math.round(timeoutMs / 1000)}s en Tier 1 completo; reintentando con --skip security...`
    );
    securityTimedOut = true;
    proc = runTier1Command(runner, skillDir, reportOutDir, timeoutMs, ['--skip', 'security']);
  }

  if (!existsSync(jsonPath)) {
    const detail = (proc.stderr || proc.stdout || proc.error?.message || '').trim().slice(0, 800);
    throw new Error(
      `SkillEvaluator no generó skillevaluator-tier1.json para "${skillName}" (exit ${proc.status}).\n${detail}`
    );
  }

  const raw = JSON.parse(readFileSync(jsonPath, 'utf8'));
  const normalized = normalizeTier1Report(skillName, raw);
  if (securityTimedOut) {
    if (!normalized.tier1.incompleteScans.includes('skillspector (timeout)')) {
      normalized.tier1.incompleteScans.push('skillspector (timeout)');
    }
    if (normalized.tier1.status === 'pass') {
      normalized.tier1.status = 'warn';
    }
  }
  return normalized;
}

function statusBadge(status) {
  if (status === 'pass') return '✅ Aprobado';
  if (status === 'warn') return '⚠️ Con advertencias';
  return '❌ Bloqueante';
}

function buildMarkdownSummary(reports, gateMode) {
  const lines = [
    COMMENT_MARKER,
    '## Evaluación de skills (NVIDIA SkillEvaluator · Tier 1)',
    '',
    '| Skill | Estado | Score | Críticos | Altos | Medios | Bajos | Escaneos incompletos |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |',
  ];

  for (const r of reports) {
    const t = r.tier1;
    const scoreStr = t.score !== null ? `${t.score}/100${t.grade ? ` (${t.grade})` : ''}` : '-';
    const incStr = t.incompleteScans.length > 0 ? t.incompleteScans.join(', ') : 'Ninguno';
    lines.push(
      `| \`${r.skill}\` | ${statusBadge(t.status)} | ${scoreStr} | ${t.severityCounts.critical} | ${t.severityCounts.high} | ${t.severityCounts.medium} | ${t.severityCounts.low} | ${incStr} |`
    );
  }

  const blockers = reports.filter((r) => r.tier1.criticalBlockers.length > 0);
  if (blockers.length > 0) {
    lines.push('');
    lines.push('### ❌ Hallazgos críticos (bloquean merge)');
    lines.push('');
    for (const r of blockers) {
      lines.push(`- **\`${r.skill}\`**:`);
      for (const b of r.tier1.criticalBlockers) {
        lines.push(`  - [${b.severity.toUpperCase()}] (${b.source}) ${b.message}`);
      }
    }
  } else {
    lines.push('');
    lines.push('✅ Sin fallos críticos de seguridad, secretos ni esquema.');
  }

  const withWarnings = reports.filter(
    (r) => r.tier1.criticalBlockers.length === 0 && r.tier1.findings.length > 0
  );
  if (withWarnings.length > 0) {
    lines.push('');
    lines.push('<details>');
    lines.push('<summary>Ver advertencias y sugerencias de calidad</summary>');
    lines.push('');
    for (const r of withWarnings) {
      const top = r.tier1.findings.slice(0, 8);
      lines.push(`#### \`${r.skill}\``);
      for (const f of top) {
        const sug = f.suggestion ? ` — _${f.suggestion}_` : '';
        lines.push(`- **[${f.severity}]** (${f.category}) ${f.message}${sug}`);
      }
      if (r.tier1.findings.length > top.length) {
        lines.push(`- _…y ${r.tier1.findings.length - top.length} hallazgo(s) más._`);
      }
      lines.push('');
    }
    lines.push('</details>');
  }

  lines.push('');
  lines.push(
    `_Política de CI: \`${gateMode}\` · Herramienta: NVIDIA/SkillEvaluator ${reports[0]?.toolVersion || ''}_`
  );

  return lines.join('\n') + '\n';
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const targetSkills = opts.skills.length > 0 ? opts.skills : listAllSkills();
  if (targetSkills.length === 0) {
    console.log('No hay skills para evaluar.');
    return;
  }

  const runner = resolveRunner();
  mkdirSync(opts.outDir, { recursive: true });
  const tmpBase = mkdtempSync(join(tmpdir(), 'skill-eval-'));

  const reports = [];
  try {
    for (const name of targetSkills) {
      console.log(`Evaluando ${name} (Tier 1)...`);
      const report = evaluateOne(runner, name, tmpBase, opts.timeoutMs);
      reports.push(report);
      writeFileSync(join(opts.outDir, `${name}.json`), JSON.stringify(report, null, 2) + '\n', 'utf8');
      const t = report.tier1;
      console.log(
        `  [${t.status}] ${name}: score=${t.score ?? '-'} (${t.grade ?? '-'}), blockers=${t.criticalBlockers.length}, warnings(M/L)=${t.severityCounts.medium}/${t.severityCounts.low}`
      );
    }
  } finally {
    rmSync(tmpBase, { recursive: true, force: true });
  }

  writeFileSync(
    join(opts.outDir, 'index.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        skills: reports.map((r) => ({
          skill: r.skill,
          status: r.tier1.status,
          score: r.tier1.score,
          grade: r.tier1.grade,
          criticalBlockers: r.tier1.criticalBlockers.length,
        })),
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  const summary = buildMarkdownSummary(reports, opts.gate);
  if (opts.summaryFile) {
    mkdirSync(dirname(resolve(opts.summaryFile)), { recursive: true });
    writeFileSync(opts.summaryFile, summary, 'utf8');
  }

  const totalBlockers = reports.reduce((sum, r) => sum + r.tier1.criticalBlockers.length, 0);
  console.log(`\nEvaluación completada: ${reports.length} skill(s), ${totalBlockers} bloqueo(s) crítico(s).`);

  if (opts.gate === 'critical' && totalBlockers > 0) {
    console.error('Fallo del quality gate: existen hallazgos críticos de seguridad, secretos o esquema.');
    process.exit(1);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
