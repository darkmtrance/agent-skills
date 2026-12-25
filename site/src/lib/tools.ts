/** Herramientas con instalador propio: se muestran en el catálogo, pero no se copian a `skills/`. */
export interface Tool {
  name: string;
  description: string;
  license: string;
  author: string;
  repo: string;
  requires: string;
  commands: { label: string; command: string }[];
  /** Indicación previa al primer uso. */
  note?: string;
  firstUse: { text: string; command: string };
}

export const tools: Tool[] = [
  {
    name: 'graphify',
    description: 'Convierte tu proyecto en un grafo que el agente consulta en vez de buscar archivo por archivo.',
    license: 'Apache-2.0',
    author: 'Graphify-Labs',
    repo: 'Graphify-Labs/graphify',
    requires: 'uv y Python 3.11.5 a 3.14',
    commands: [
      { label: '1. Instalar el CLI', command: 'uv tool install graphifyy' },
      { label: '2. Añadirlo a Claude Code', command: 'graphify install' },
      { label: '2. O añadirlo a Copilot CLI', command: 'graphify install --platform copilot' },
    ],
    note: 'El paquete se escribe con doble «y».',
    firstUse: { text: 'Después, crea el grafo con', command: '/graphify .' },
  },
  {
    name: 'openspec',
    description: 'Acuerdas con el agente qué se va a construir antes de escribir código.',
    license: 'MIT',
    author: 'Fission-AI',
    repo: 'Fission-AI/OpenSpec',
    requires: 'Node 22.20 o superior',
    commands: [
      { label: '1. Instalar el CLI', command: 'npm install -g @fission-ai/openspec@latest' },
      { label: '2. Activarlo en tu proyecto', command: 'openspec init' },
    ],
    firstUse: { text: 'Después, pide el primer cambio con', command: '/openspec-propose' },
  },
];
