# Plan de implementación: soporte para Microsoft APM (Agent Package Manager)

Plan para habilitar [**Microsoft APM**](https://github.com/microsoft/apm) en `darkmtrance/agent-skills` manteniendo compatibilidad total con `npx skills add`, el catálogo web Astro (`site/`), la sincronización (`scripts/sync-skills.mjs`) y la evaluación con NVIDIA `SkillEvaluator`.

## Contexto y decisión de diseño

- La estructura actual `skills/<nombre>/SKILL.md` ya es reconocida de forma nativa por APM como repositorio de colección de skills (*nested skills layout*).
- **Decisión:** adoptar **compatibilidad dual** (conservar `skills/<nombre>/SKILL.md` en la raíz) en lugar de migrar a `.apm/skills/`. Así no se rompe ninguna herramienta ni workflow existente.

---

## Fase 1 — Manifiesto base y versionado semántico

- [x] Crear `apm.yml` en la raíz con metadatos del paquete (sin fijar `targets:` para no restringir clientes):
  ```yaml
  name: agent-skills
  version: 1.0.0
  description: Colección curada de skills para agentes de IA
  author: darkmtrance
  license: MIT
  ```
- [x] Crear `CHANGELOG.md` con la versión inicial `1.0.0` listando los 6 skills actuales (`archify`, `confluent-skill-reviewer`, `create-doc`, `impeccable`, `organize-docs`, `security-audit`).
- [ ] Crear y publicar el primer tag SemVer `v1.0.0` alineado con `version` en `apm.yml`:
  ```bash
  git tag -a v1.0.0 -m "v1.0.0"
  git push --follow-tags
  ```

## Fase 2 — Validación local y prueba como consumidor

- [x] Instalar APM localmente (`pip install apm-cli` o el instalador oficial de `microsoft/apm`).
- [ ] Probar en un repositorio consumidor de prueba (hecho contra `main`; falta repetirlo con `#v1.0.0` cuando exista el tag):
  ```bash
  apm init -y
  apm install darkmtrance/agent-skills#v1.0.0 --skill create-doc
  apm install darkmtrance/agent-skills#v1.0.0
  ```
- [x] Verificar que se genera `apm.lock.yaml` con commit SHA y hashes SHA-256, y que los skills se despliegan en los directorios del cliente (`.agents/skills/`, `.claude/skills/`, etc.).
- [x] Ejecutar `apm audit` para confirmar que no hay drift ni caracteres Unicode ocultos en ninguno de los skills.

## Fase 3 — Integración en CI/CD

- [x] Crear `.github/workflows/validate-apm.yml` (PRs sobre `skills/**`, `apm.yml` y `CHANGELOG.md`):
  - Valida la versión con `scripts/check-release.mjs`, instala el paquete en un proyecto temporal y ejecuta allí `apm audit --ci`.
  - Va aparte de `evaluate-skills.yml` porque ese workflow evalúa todos los skills cuando no cambia ninguno, y un PR que solo sube la versión quedaría bloqueado por hallazgos ajenos.
  - Se audita el proyecto temporal porque `apm audit` en la raíz no revisa `skills/`.
- [x] En `.github/workflows/sync-skills.yml`:
  - Incluir en la descripción del PR automático de los lunes un recordatorio para actualizar `version` en `apm.yml`, registrar cambios en `CHANGELOG.md` y crear un nuevo tag SemVer tras el merge.

## Fase 4 — Catálogo web (`site/`) y documentación

- [x] Actualizar `README.md` para mostrar la instalación con `apm install` (paquete completo, skill individual y pin por tag `#v1.0.0`) junto a `npx skills add`.
- [x] En `site/` (Astro), añadir pestañas **APM (recomendado, inicial) / npx skills** en la portada y en cada ficha de skill, leyendo el repo desde `skills.config.json` y la versión desde `apm.yml`.
- [x] Añadir en la portada la sección «Por qué recomiendo APM» y mencionar APM en el pie de página.
- [x] Actualizar `AGENTS.md` con la convención de mantener sincronizados `apm.yml` (`version`), `CHANGELOG.md` y el tag git en cada release.

## Fase 5 (Opcional / Futura) — Primitivas nativas `.apm/`

Solo si en el futuro `agent-skills` pasa a distribuir más que skills (instrucciones, agentes, prompts, hooks o servidores MCP):

- [ ] Añadir `.apm/` (`instructions/`, `agents/`, `prompts/`, `hooks/`) junto a `apm.yml`.
- [ ] Evaluar si los skills externos de `skills.sources.json` pasan a ser dependencias transitivas en `apm.yml` (manteniendo `sync-skills.mjs` si el sitio Astro y `npx skills` siguen leyendo los archivos locales del repo).
