import { readdirSync, readFileSync, lstatSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';

const ROOT = join(process.cwd(), '..');
const SKILLS_DIR = join(ROOT, 'skills');
const SOURCES_PATH = join(ROOT, 'skills.sources.json');
const TIER1_REPORTS_DIR = join(process.cwd(), '.eval-reports');
const DEEP_EVALS_DIR = join(ROOT, 'evaluations');

export const config = JSON.parse(readFileSync(join(ROOT, 'skills.config.json'), 'utf8')) as {
  repo: string;
  branch: string;
  title: string;
  tagline: string;
};

/** Versión del paquete en apm.yml; debe existir como tag git `v<versión>`. */
export const packageVersion = (() => {
  const { data } = matter(`---\n${readFileSync(join(ROOT, 'apm.yml'), 'utf8')}\n---\n`);
  if (!data.version) throw new Error('apm.yml: falta "version"');
  return String(data.version);
})();

export interface SkillSource {
  repo: string;
  branch?: string;
  path?: string;
  url: string;
}

type SourcesManifest = Record<string, { repo: string; branch?: string; path?: string }>;

const sourcesManifest: SourcesManifest = existsSync(SOURCES_PATH)
  ? JSON.parse(readFileSync(SOURCES_PATH, 'utf8'))
  : {};

function resolveSource(name: string): SkillSource | undefined {
  const entry = sourcesManifest[name];
  if (!entry?.repo) return undefined;
  const url = /^https?:\/\//i.test(entry.repo)
    ? entry.repo.replace(/\.git$/, '')
    : `https://github.com/${entry.repo}`;
  return { repo: entry.repo, branch: entry.branch, path: entry.path, url };
}

export type EvalStatus = 'pass' | 'warn' | 'fail';

export interface Tier1Check {
  name: string;
  status: string;
  passed: boolean;
  skipped?: boolean;
  incompleteScans?: string[];
}

export interface Tier1Finding {
  id?: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  category: string;
  check: string;
  message: string;
  suggestion?: string;
  occurrences?: number;
}

export interface Tier1Blocker {
  source: string;
  severity: string;
  message: string;
}

export interface Tier1Harness {
  id: string;
  name: string;
  status: string;
}

export interface Tier1Evaluation {
  status: EvalStatus;
  rawStatus: string;
  overallPassed: boolean;
  incompleteScans: string[];
  score: number | null;
  grade: string | null;
  skillType: string | null;
  estimatedTokens: number | null;
  recommendedMaxTokens: number | null;
  dimensions: {
    correctness: number;
    discoverability: number;
    reliability: number;
    efficiency: number;
  } | null;
  checks: Tier1Check[];
  severityCounts: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  criticalBlockers: Tier1Blocker[];
  harnesses: Tier1Harness[];
  findings: Tier1Finding[];
  totalFindings: number;
}

export interface DeepEvaluation {
  updatedAt?: string;
  tier2?: {
    evaluatedAt: string;
    status: EvalStatus;
    model: string | null;
    overlapFindings: number;
    summary: string;
    highlights?: { severity: string; message: string; suggestion?: string }[];
  };
  tier3?: {
    evaluatedAt: string;
    agent: string | null;
    model: string | null;
    sufficiency: string;
    withSkillRate: number | null;
    baselineRate: number | null;
    skillLift: number | null;
    casesEvaluated: number | null;
    summary: string;
  };
}

export interface SkillEvaluation {
  tool: string;
  toolVersion?: string;
  generatedAt?: string;
  tier1?: Tier1Evaluation;
  deep?: DeepEvaluation;
}

function readJsonSafe<T>(filePath: string): T | undefined {
  if (!existsSync(filePath)) return undefined;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8')) as T;
  } catch {
    return undefined;
  }
}

function resolveEvaluation(name: string): SkillEvaluation | undefined {
  const tier1Raw = readJsonSafe<{
    tool?: string;
    toolVersion?: string;
    generatedAt?: string;
    tier1?: Tier1Evaluation;
  }>(join(TIER1_REPORTS_DIR, `${name}.json`));

  const deepRaw = readJsonSafe<DeepEvaluation>(join(DEEP_EVALS_DIR, name, 'deep.json'));

  if (!tier1Raw?.tier1 && !deepRaw) return undefined;

  return {
    tool: tier1Raw?.tool || 'NVIDIA/SkillEvaluator',
    toolVersion: tier1Raw?.toolVersion,
    generatedAt: tier1Raw?.generatedAt || deepRaw?.updatedAt,
    tier1: tier1Raw?.tier1,
    deep: deepRaw,
  };
}

export interface Skill {
  name: string;
  description: string;
  version?: string;
  license?: string;
  author?: string;
  source?: SkillSource;
  evaluation?: SkillEvaluation;
  body: string;
  files: string[];
  fileCount: number;
  sizeKB: number;
}

function walk(dir: string, out: number[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = join(dir, entry.name);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink()) {
      throw new Error(`Enlace simbólico no permitido en el catálogo: ${full}`);
    }
    if (stat.isDirectory()) walk(full, out);
    else if (stat.isFile()) out.push(stat.size);
  }
  return out;
}

let cache: Skill[] | undefined;

export function getSkills(): Skill[] {
  if (cache) return cache;
  cache = readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(SKILLS_DIR, d.name, 'SKILL.md')))
    .map((d) => {
      const dir = join(SKILLS_DIR, d.name);
      const { data, content } = matter(readFileSync(join(dir, 'SKILL.md'), 'utf8'));
      if (!data.name || !data.description) {
        throw new Error(`skills/${d.name}/SKILL.md: faltan "name" o "description" en el frontmatter`);
      }
      if (data.name !== d.name) {
        throw new Error(`skills/${d.name}: el name del frontmatter ("${data.name}") debe coincidir con la carpeta`);
      }
      const sizes = walk(dir);
      const top = readdirSync(dir, { withFileTypes: true })
        .map((e) => (e.isDirectory() ? `${e.name}/` : e.name))
        .sort((a, b) => Number(b.endsWith('/')) - Number(a.endsWith('/')) || a.localeCompare(b));
      const skill: Skill = {
        name: data.name,
        description: String(data.description),
        version: data.version ?? data.metadata?.version,
        license: data.license,
        author: data.author ?? data.metadata?.author,
        source: resolveSource(data.name),
        evaluation: resolveEvaluation(data.name),
        body: content,
        files: top,
        fileCount: sizes.length,
        sizeKB: Math.round(sizes.reduce((s, n) => s + n, 0) / 1024),
      };
      return skill;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return cache;
}

const NPX = `npx skills add ${config.repo}`;
const APM = `apm install ${config.repo}#v${packageVersion}`;

export const installAll = {
  apm: [{ label: 'Instalar todos', command: APM }],
  npx: [{ label: 'Instalar todos', command: NPX }],
};

export const installOne = (name: string) => {
  const variants = (base: string, claude: string, copilot: string) => [
    { label: 'Instalar en este proyecto', command: `${base} --skill ${name}` },
    { label: 'Instalar global para Claude Code', command: `${base} --skill ${name} -g ${claude}` },
    { label: 'Instalar global para GitHub Copilot', command: `${base} --skill ${name} -g ${copilot}` },
  ];
  return {
    apm: variants(APM, '-t claude', '-t copilot'),
    npx: variants(NPX, '-a claude-code', '-a github-copilot'),
  };
};

export const githubUrl = (name?: string) =>
  `https://github.com/${config.repo}${name ? `/tree/${config.branch}/skills/${name}` : ''}`;

export const shortDescription = (d: string, max = 180) => {
  const first = d.split(/(?<=\.)\s/)[0];
  return first.length <= max ? first : first.slice(0, max).replace(/\s\S*$/, '') + '…';
};
