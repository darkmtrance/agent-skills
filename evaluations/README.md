# Snapshots de evaluación profunda (Tier 2 / Tier 3)

Esta carpeta almacena **solo** los snapshots versionados de evaluaciones profundas (Tier 2 de solapamiento semántico o Tier 3 de *Skill Lift* en vivo) generados bajo demanda mediante el workflow [`.github/workflows/evaluate-deep.yml`](../.github/workflows/evaluate-deep.yml).

- **Tier 1 (estático, sin API key):** se genera al vuelo en CI (`site/.eval-reports/`, ignorado en git) y no se guarda aquí.
- **Tier 2 / Tier 3 (con LLM):** se guarda en `evaluations/<nombre-del-skill>/deep.json` para que el catálogo web (`site/`) muestre la evidencia sin tener que re-ejecutar LLMs en cada deploy.
- **Nunca guardes reportes dentro de `skills/<nombre>/`**, para evitar contaminar lo que instala `npx skills add`.
