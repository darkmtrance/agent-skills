# Mis skills favoritos

Repositorio y catálogo web de los skills para agentes de IA que uso. Cada skill vive en `skills/<nombre>/SKILL.md`, y el sitio en `site/` se genera a partir de esas carpetas. El catálogo también muestra [herramientas con instalador propio](#herramientas-recomendadas), que no se copian a `skills/`.

## Instalar

### Con APM (recomendado)

[APM](https://github.com/microsoft/apm) declara skills, plugins y servidores MCP en un solo `apm.yml`, bloquea Unicode oculto crítico al instalar y permite comprobar en CI que nadie modificó lo instalado (`apm audit --ci`).

```bash
pip install apm-cli

# todos
apm install darkmtrance/agent-skills#v1.1.1

# un skill
apm install darkmtrance/agent-skills#v1.1.1 --skill archify

# global para Claude Code
apm install darkmtrance/agent-skills#v1.1.1 --skill archify -g -t claude

# global para GitHub Copilot
apm install darkmtrance/agent-skills#v1.1.1 --skill archify -g -t copilot
```

### Con npx skills

Útil para probar un skill sin instalar otro CLI. Usa [`skills`](https://www.npmjs.com/package/skills) (Node 18+):

```bash
# ver qué hay
npx skills add darkmtrance/agent-skills --list

# un skill
npx skills add darkmtrance/agent-skills --skill archify

# global para Claude Code
npx skills add darkmtrance/agent-skills --skill archify -g -a claude-code

# global para GitHub Copilot
npx skills add darkmtrance/agent-skills --skill archify -g -a github-copilot

# todos
npx skills add darkmtrance/agent-skills
```

## Herramientas recomendadas

No están en `skills/` porque traen su propio instalador, que añade sus skills al agente que elijas. En la web aparecen en el catálogo con la etiqueta «Requiere CLI»; sus datos están en `site/src/lib/tools.ts`.

### OpenSpec

[OpenSpec](https://github.com/Fission-AI/OpenSpec) (MIT) sirve para acordar con el agente qué se va a construir antes de escribir código. Requiere Node 22.20 o superior:

```bash
npm install -g @fission-ai/openspec@latest

# dentro de tu proyecto
openspec init
```

### graphify

[graphify](https://github.com/Graphify-Labs/graphify) (Apache-2.0) convierte el proyecto en un grafo que el agente puede consultar. Requiere [uv](https://docs.astral.sh/uv/) y Python 3.11.5 a 3.14. El paquete se llama `graphifyy`, con doble «y»:

```bash
uv tool install graphifyy

# Claude Code
graphify install

# GitHub Copilot CLI
graphify install --platform copilot
```

## Agregar un favorito

1. Copia la carpeta del skill a `skills/<nombre>/`. El `name` del frontmatter del `SKILL.md` tiene que coincidir con el nombre de la carpeta.
2. Si proviene de un repositorio externo, regístralo en `skills.sources.json` (con `repo`, opcionalmente `branch` y `path`) para que se sincronice automáticamente.
3. Conserva el LICENSE y la autoría originales. En los skills de `skills.sources.json`, la sincronización copia la licencia desde la raíz del repo de origen si el skill no trae la suya.
4. Haz commit y push a `main`. GitHub Actions regenera y publica el sitio.

### Agregar una herramienta con instalador propio

Si los skills los instala su propio CLI, no los copies a `skills/`:

1. Añade una entrada en `site/src/lib/tools.ts` con su licencia, autoría, repo, requisitos y comandos oficiales. De ahí salen la tarjeta y la ficha `/tools/<nombre>/`.
2. Añádela a [Herramientas recomendadas](#herramientas-recomendadas).
3. Haz commit y push a `main`. No hace falta publicar una versión, porque el paquete de APM no cambia.

## Publicar una versión

Los comandos de APM del catálogo apuntan al tag `v<versión>`, y la versión se lee de `apm.yml`. Si el tag no existe, esos comandos fallan.

1. Sube `version` en `apm.yml`, añade la entrada en `CHANGELOG.md` y actualiza el tag en los ejemplos de este README.
2. Comprueba que coinciden: `node scripts/check-release.mjs`.
3. Haz commit y publica el commit y el tag juntos:

```bash
git tag -a v1.1.1 -m "v1.1.1"
git push --follow-tags
```

En Pull Requests, [`.github/workflows/validate-apm.yml`](.github/workflows/validate-apm.yml) instala el paquete con APM en un proyecto temporal y lo audita.

## Sincronizar skills externos

Los skills declarados en `skills.sources.json` se actualizan mediante `scripts/sync-skills.mjs`:

```bash
# comprobar si hay cambios sin escribir archivos
node scripts/sync-skills.mjs --dry-run

# sincronizar todos los skills externos
node scripts/sync-skills.mjs

# sincronizar uno específico
node scripts/sync-skills.mjs archify
```

En GitHub, el workflow [`.github/workflows/sync-skills.yml`](.github/workflows/sync-skills.yml) ejecuta esta sincronización todos los lunes (y bajo demanda con `workflow_dispatch`), verifica que el sitio compile y abre un Pull Request si detecta cambios. Para que pueda crear PRs, habilita en GitHub **Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**.

## Evaluación de skills (CI y catálogo)

Los skills del catálogo se evalúan automáticamente con [NVIDIA SkillEvaluator](https://github.com/NVIDIA/SkillEvaluator) sin guardar reportes dentro de `skills/<nombre>/` (para no contaminar `npx skills add`):

- **Tier 1 (estático, sin API key):** analiza esquema, calidad de documentación, seguridad (SkillSpector), secretos (Gitleaks), PII, licencias y compatibilidad de harnesses.
  - En Pull Requests que modifiquen `skills/**`, [`.github/workflows/evaluate-skills.yml`](.github/workflows/evaluate-skills.yml) comenta la tabla de resultados y bloquea el merge solo ante fallos críticos nuevos (seguridad, secretos o esquema roto). Para saber cuáles son nuevos, evalúa también la versión de la rama base; los que ya existían aparecen en el comentario, pero no bloquean.
  - En cada deploy a GitHub Pages, [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) genera los reportes al vuelo en `site/.eval-reports/` (ignorado en git) para mostrar el badge y el desglose en la ficha de cada skill.
- **Tier 2 / Tier 3 (profundo, bajo demanda):** [`.github/workflows/evaluate-deep.yml`](.github/workflows/evaluate-deep.yml) permite lanzar evaluación de solapamiento (Tier 2) o *Skill Lift* en vivo (Tier 3) manualmente desde GitHub Actions (requiere configurar `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` o `NVIDIA_API_KEY` en Secrets) y guarda el snapshot en `evaluations/<nombre>/deep.json`.

Para ejecutar la evaluación Tier 1 localmente (requiere [`uv`](https://docs.astral.sh/uv/) o `skillevaluator`):

```bash
# evaluar todos los skills y generar reportes para el sitio local
node scripts/evaluate-skills.mjs

# evaluar un skill concreto con gate crítico
node scripts/evaluate-skills.mjs --gate critical create-doc
```

## Desarrollo local

```bash
cd site
npm install
npm run dev      # http://localhost:4321/agent-skills/
npm run build
```

## Configuración

En `skills.config.json` están el repo (`usuario/repo`), la rama, el título y el texto de presentación. De ahí salen los comandos de instalación y la URL de GitHub Pages (`https://<usuario>.github.io/<repo>/`).

Para el primer deploy, en GitHub ve a **Settings → Pages → Source: GitHub Actions**.

## Créditos

| Skill | Autor / origen | Licencia |
|---|---|---|
| archify | tt-a1i | Apache-2.0 (ver `skills/archify/LICENSE`, `NOTICE`) |
| impeccable | pbakaus | Apache-2.0 (ver `skills/impeccable/LICENSE`, `NOTICE.md`) |
| security-audit | Cloudflare | MIT (ver `skills/security-audit/LICENSE`) |
| confluent-skill-reviewer | Confluent | Apache-2.0 (ver `skills/confluent-skill-reviewer/LICENSE`) |
| create-doc | propio (inspirado en CodelyTV/agent-harness, MIT) | MIT |
| organize-docs | propio | MIT |
