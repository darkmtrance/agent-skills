# Publicar el catálogo de skills

## Regla

Mantén los skills desarrollados en `skills/<nombre>/` y publícalos en la web mediante GitHub Pages; no dupliques ni mantenas manualmente el contenido visible del catálogo.

## Por qué

- Centraliza los skills favoritos en un único repositorio y una URL compartible.
- Evita que el catálogo web se separe del contenido instalado por el CLI.
- Permite que compartir el repositorio, copiar comandos y reutilizar los skills sea un flujo único.

## Ejemplos

### ✅ Bien: el skill vive en el directorio fuente y se publica con el despliegue existente

```text
skills/archify/SKILL.md
```

```json
{
  "repo": "darkmtrance/agent-skills",
  "branch": "main"
}
```

Cada cambio confirmado en `main` ejecuta el workflow que genera `site/dist` y despliega el catálogo.

### ❌ Mal: editar solo los archivos generados o mantener una copia distinta del catálogo

```text
site/dist/skills/archify/index.html
```

No agregues un skill solo dentro de `site/dist/` ni mantengas otra copia de su `SKILL.md`; estos archivos son generados y no deben ser la fuente de verdad.

## Excepciones

- Las herramientas que instalan sus skills con su propio CLI (OpenSpec, graphify) no se copian a `skills/`: se declaran en `site/src/lib/tools.ts` y aparecen con la etiqueta «Requiere CLI». No forman parte del paquete de APM ni pasan por la evaluación.
- Para probar cambios visuales o de generación, puede ejecutarse `npm run dev` o `npm run build` localmente.
- Antes del primer despliegue, GitHub Pages debe configurarse en el repositorio con `GitHub Actions` como fuente.

## En el código

- [`README.md`](../../README.md): describe cómo agregar favoritos, sincronizar externos y desarrollar el sitio localmente.
- [`skills.config.json`](../../skills.config.json): configura el repositorio, la rama y el texto del catálogo.
- [`skills.sources.json`](../../skills.sources.json): declara los repositorios origen de los skills externos.
- [`apm.yml`](../../apm.yml): declara el paquete para APM; su `version` define el tag que usan los comandos del catálogo.
- [`scripts/check-release.mjs`](../../scripts/check-release.mjs): comprueba que `apm.yml` y `CHANGELOG.md` declaran la misma versión.
- [`.github/workflows/validate-apm.yml`](../../.github/workflows/validate-apm.yml): instala el paquete con APM en Pull Requests y lo audita.
- [`scripts/sync-skills.mjs`](../../scripts/sync-skills.mjs): sincroniza `skills/<nombre>/` desde los repositorios declarados en `skills.sources.json`.
- [`scripts/evaluate-skills.mjs`](../../scripts/evaluate-skills.mjs): ejecuta `NVIDIA/SkillEvaluator` (Tier 1, sin API key) sobre `skills/<nombre>/` y escribe reportes normalizados en `site/.eval-reports/` (fuera de `skills/` y sin commitear).
- [`scripts/evaluation-gate.mjs`](../../scripts/evaluation-gate.mjs): separa los hallazgos críticos nuevos de los que ya existían en la rama base.
- [`scripts/save-deep-eval.mjs`](../../scripts/save-deep-eval.mjs): guarda snapshots opcionales de Tier 2 / Tier 3 en `evaluations/<nombre>/deep.json`.
- [`.github/workflows/evaluate-skills.yml`](../../.github/workflows/evaluate-skills.yml): evalúa los skills modificados en Pull Requests, comenta el resumen y bloquea solo ante hallazgos críticos de seguridad, secretos o esquema que no estén ya en la rama base.
- [`.github/workflows/evaluate-deep.yml`](../../.github/workflows/evaluate-deep.yml): workflow manual (`workflow_dispatch`) para ejecutar Tier 2 o Tier 3 con un proveedor LLM y abrir PR con el snapshot.
- [`.github/workflows/sync-skills.yml`](../../.github/workflows/sync-skills.yml): ejecuta la sincronización semanal o manual y abre un Pull Request si hay cambios.
- [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml): genera los reportes Tier 1 al vuelo, regenera el sitio y lo publica al cambiar `main`.
- [`site/src/lib/skills.ts`](../../site/src/lib/skills.ts): lee las carpetas de `skills/`, los reportes de `site/.eval-reports/` y los snapshots de `evaluations/` para generar los datos del catálogo.
- [`site/src/lib/tools.ts`](../../site/src/lib/tools.ts): declara las herramientas con instalador propio, sus requisitos y sus comandos.

## Relacionado

- [`README.md`](../../README.md)
