# Changelog

Versiones del paquete `agent-skills`. El número coincide con `version` en `apm.yml` y con el tag git `v<versión>`. Cada skill mantiene además su propia versión en el frontmatter de su `SKILL.md`.

## 1.1.1

Añade el archivo de licencia que faltaba en tres skills de terceros. Sus instrucciones no cambian:

- `impeccable`: Apache-2.0, con su `NOTICE.md`.
- `security-audit`: MIT.
- `confluent-skill-reviewer`: Apache-2.0.

## 1.1.0

Actualiza tres skills externos desde sus repositorios de origen:

- `archify`: 3.3 → 3.4.
- `impeccable`: 4.10.0 → 4.13.16.
- `security-audit` (sin versión propia, commit `ff8913c`): añade revisión de un diff o PR, revisión por unidades y comprobación de dependencias.

## 1.0.0

Primera versión instalable con [APM](https://github.com/microsoft/apm). Incluye 6 skills:

- `archify`
- `confluent-skill-reviewer`
- `create-doc`
- `impeccable`
- `organize-docs`
- `security-audit`
