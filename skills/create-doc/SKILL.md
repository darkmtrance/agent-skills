---
name: create-doc
description: "Use when documenting a team convention as a standalone doc under docs/ after a correction or explicit request. Not for READMEs, API docs, or reorganizing docs (use organize-docs)."
license: MIT
metadata:
  author: darkmtrance
  version: "1.2.0"
  last_updated: "2026-12-17"
  inspired-by: "CodelyTV/agent-harness create-doc (MIT)"
  tags:
    - documentation
    - conventions
    - agents-md
    - knowledge-base
---

# Documentar una convención del equipo

## Purpose

Convierte una corrección puntual o una regla no escrita del equipo en conocimiento permanente: un documento corto, autocontenido y fácil de localizar en `docs/<categoría>/`, para que cualquier agente pueda leerlo de forma aislada sin cargar el resto de la documentación.

Se usa principalmente en dos situaciones:
- **Después de una corrección:** el usuario corrigió tu implementación por una convención que no estaba documentada ("aquí no lo hacemos así", "usa X en vez de Y", "que no vuelva a pasar").
- **Sin contexto previo:** el usuario describe la convención directamente en su mensaje; en ese caso busca ejemplos reales en el repositorio que la sigan y que no la sigan.

## Prerequisites

- Acceso de lectura/escritura al repositorio (para inspeccionar `docs/`, buscar ejemplos reales en el código y actualizar `AGENTS.md` o `CLAUDE.md`).
- Plantilla de referencia en [`references/plantilla.md`](references/plantilla.md).

## Instructions

### 1. Extraer la convención

De la conversación (o de la descripción del usuario y el código existente), identifica:

| Qué | De dónde sale |
|---|---|
| **Regla** | Qué se corrigió, formulado como una instrucción clara y verificable |
| **Por qué** | El motivo que dio el usuario o el problema que evita. Si no hay motivo, pregunta: no lo inventes |
| **Ejemplo ✅** | La versión corregida o aprobada por el usuario |
| **Ejemplo ❌** | La versión original o el antipatrón a evitar |
| **Casos reales** | Archivos del repo que ya siguen la regla (búscalos con grep o glob) |
| **Excepciones** | Situaciones en las que la regla no aplica, si se mencionaron |
| **Relacionados** | Docs existentes en `docs/` que tocan el mismo tema |

### 2. Elegir y validar la ubicación

- Lista `docs/` para ver las categorías existentes (`backend/`, `frontend/`, `testing/`, `database/`, `deployment/`…) y usa la que encaje.
- Si `docs/` no existe o ninguna categoría encaja, crea una carpeta corta en `kebab-case`.
- Nombra el archivo como `docs/<categoría>/<nombre-de-la-convención>.md`, en `kebab-case` y describiendo la regla, no el problema (`object-mothers.md`, no `tests-feos.md`).
- **Validación previa:** antes de crear el archivo, comprueba si ya existe un doc sobre el mismo tema. Si existe, amplíalo en lugar de duplicarlo.

### 3. Preguntar solo si hace falta

Pregunta al usuario **solo** si:
- la regla admite más de una interpretación,
- en el código hay patrones contradictorios y no está claro cuál es el válido,
- no hay un motivo claro para la regla,
- se mencionaron excepciones sin explicarlas.

Si la conversación ya lo deja claro, escribe el documento directamente.

### 4. Escribir el doc

Sigue la estructura y las reglas de [`references/plantilla.md`](references/plantilla.md). Escribe en el mismo idioma que los docs existentes; si aún no hay docs, usa el idioma del usuario.

### 5. Registrar el doc en el índice

- Agrega una línea al índice de docs en `AGENTS.md` (o `CLAUDE.md`, el que use el proyecto): `- [Título](docs/categoría/archivo.md): una frase sobre cuándo aplica`.
- Si no hay índice, crea una sección `## Docs` al final de `AGENTS.md`.
- Si el repo ya tiene `.github/copilot-instructions.md` con sección `## Docs`, sincroniza también esa línea usando ruta `../docs/categoría/archivo.md`.

### 6. Cerrar

Responde con:
- la ruta del doc creado o actualizado,
- la regla resumida en una línea,
- si la regla se puede comprobar automáticamente (lint, test o formateador), una sugerencia concreta para automatizarla.

## Examples

Entrada del usuario después de corregir un PR:

```text
Documenta como convención que los endpoints públicos siempre validan el body con Zod antes de tocar el servicio.
```

Resultado esperado:
1. Crea `docs/backend/validar-payloads-con-zod.md` usando [`references/plantilla.md`](references/plantilla.md) con ejemplos ✅/❌ sacados del código real del repo.
2. Agrega la entrada en `AGENTS.md`:

```markdown
## Docs

- [Validar payloads con Zod](docs/backend/validar-payloads-con-zod.md): aplica al crear o modificar endpoints HTTP públicos.
```

## Limitations

- **Un doc = una convención:** si detectas dos reglas independientes, crea dos documentos separados; si supera ~80 líneas probablemente mezcla más de una convención.
- No usar para READMEs, documentación de API, guías para usuarios finales ni para reorganizar documentación existente (para eso usa `organize-docs`).
- Los ejemplos deben basarse en código real del proyecto o derivados directos, nunca en ejemplos genéricos inventados.

## Troubleshooting

- **Error: No se encuentra un motivo ("Por qué") en la conversación.**
  - *Causa:* El usuario pidió cambiar algo pero no explicó qué problema evita la convención.
  - *Solución:* Detente y pregunta el motivo antes de escribir el doc; nunca inventes justificaciones.
- **Error: Ya existe un documento en `docs/` que cubre parcialmente la misma regla.**
  - *Causa:* Una convención relacionada fue documentada antes con otro nombre.
  - *Solución:* Actualiza o amplía el documento existente y ajusta su línea en `AGENTS.md` en lugar de crear un duplicado.
- **Error: El proyecto no tiene `AGENTS.md` ni `CLAUDE.md`.**
  - *Causa:* Es el primer documento de convenciones del repositorio.
  - *Solución:* Crea `AGENTS.md` en la raíz con una sección `## Docs` apuntando al archivo nuevo.
