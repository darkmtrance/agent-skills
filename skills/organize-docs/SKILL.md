---
name: organize-docs
description: "Use when reorganizing existing Markdown docs, auditing AGENTS.md or Copilot instructions, or deduplicating conventions into docs/. For one new convention, use create-doc."
license: MIT
metadata:
  author: darkmtrance
  version: "1.3.0"
  last_updated: "2026-12-17"
  tags:
    - documentation
    - organization
    - agents-md
    - copilot-instructions
---

# Ordenar la documentación existente

## Purpose

Ordena la documentación Markdown existente en un repositorio para que quede con la misma forma que deja `create-doc`: un documento por convención en `docs/<categoría>/`, con una plantilla común y un `AGENTS.md` (y `.github/copilot-instructions.md`, si aplica) que sirva de índice corto y sincronizado.

Úsalo cuando el usuario pida ordenar o reestructurar `docs/`, limpiar `AGENTS.md`, revisar `.github/copilot-instructions.md` o `.github/instructions/*.instructions.md`, o unificar convenciones dispersas y duplicadas. **No se pierde contenido, no se rompen enlaces y no se modifica ningún archivo hasta que el usuario aprueba el plan.**

## Prerequisites

- Acceso de lectura/escritura al repositorio y al comando `git` (para comprobar el estado del árbol y mover archivos con `git mv` conservando el historial).
- Referencias incluidas en este skill:
  - [`references/instrucciones-agentes.md`](references/instrucciones-agentes.md)
  - [`references/plantilla.md`](references/plantilla.md)
  - [`references/indice.md`](references/indice.md)

## Instructions

### Reglas de seguridad (obligatorias antes de editar)

- **Comprueba `git status` antes de cambiar nada.** Si hay cambios sin commitear en los `.md` que vas a tocar, pídele al usuario que haga commit o stash. Si el proyecto no es un repo git, avísale y pide confirmación explícita antes de seguir.
- Mueve archivos con `git mv`, no copiando y borrando, para conservar el historial.
- **No inventes reglas ni ejemplos.** Al dividir o fusionar, reorganiza el texto existente; solo puedes reescribirlo para que encaje en la plantilla.
- **Las contradicciones las decide el usuario.** Nunca elijas tú entre dos versiones incompatibles de una regla.
- **Los archivos de instrucciones de agentes no se mueven fuera de su ruta obligatoria** (`AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`): se validan y sincronizan según [`references/instrucciones-agentes.md`](references/instrucciones-agentes.md).
- **No toques documentación para usuarios finales** (README público, CHANGELOG, LICENSE, docs de API generadas, ADRs con fecha). Lístalos como "fuera de alcance".

### 1. Inventario

1. Busca todos los `.md` y `.mdx` (excluye `node_modules/`, `dist/`, `.git/` y carpetas de skills como `.claude/skills/` o `.agents/skills/`). **Incluye `.github/`** (`copilot-instructions.md` e `instructions/*.instructions.md`) y variantes mal ubicadas o mal escritas (`copilot-instruction.md`, `copilot-instructions.md` en la raíz).
2. Por cada archivo anota: ruta, título, tamaño en líneas, temas que trata y enlaces entrantes y salientes (para los entrantes, haz grep de su nombre en todo el repo, código incluido).
3. Clasifica cada archivo:
   - **Convención única:** ya trata un solo tema.
   - **Monolítico:** mezcla varios temas y conviene dividirlo.
   - **Duplicado:** el mismo tema aparece en otro archivo.
   - **Contradicción:** dos archivos dicen cosas incompatibles.
   - **Obsoleto:** nombra archivos, librerías o comandos que ya no existen en el repo (verifícalo).
   - **Instrucciones de agente:** `AGENTS.md`, `CLAUDE.md` y archivos de Copilot. Aplica las validaciones de [`references/instrucciones-agentes.md`](references/instrucciones-agentes.md) y anota cada problema (ruta incorrecta, `applyTo` sin coincidencias, enlace roto, índice desincronizado, regla incrustada).
   - **Fuera de alcance:** ver reglas de seguridad.

Si hay más de ~40 archivos, delega el inventario por carpetas a subagentes si están disponibles.

### 2. Propuesta (sin tocar nada)

Muestra al usuario un plan con:

1. **Estructura final** de `docs/` como árbol de carpetas. Reutiliza categorías existentes y crea pocas nuevas en `kebab-case`.
2. **Tabla de acciones** (una fila por archivo):
   - Acciones de documentación: `dejar`, `mover`, `renombrar`, `dividir`, `fusionar`, `adaptar a plantilla`, `marcar obsoleto`, `fuera de alcance`.
   - Acciones de instrucciones de agente: `validar`, `sincronizar índice`, `extraer a docs`, `corregir applyTo`.
3. **Contradicciones:** pregúntalas al usuario mostrando las dos versiones y su origen.
4. **Obsoletos:** pregunta si se borran o se conservan con una nota.
5. **Borrador del índice nuevo** de `AGENTS.md` y de `.github/copilot-instructions.md`, con las rutas relativas de cada uno. Si no existe `copilot-instructions.md`, pregunta si el equipo usa Copilot antes de proponer crearlo.

Espera aprobación explícita antes de aplicar cambios. El usuario puede aprobar todo o solo algunas filas.

### 3. Aplicar

Sigue este orden para mantener trazables los enlaces:

1. `git mv` de los archivos que se mueven o renombran.
2. Dividir los monolíticos creando un archivo por tema con [`references/plantilla.md`](references/plantilla.md). Borra el archivo original solo si todo su contenido quedó repartido.
3. Fusionar duplicados en el destino conservando los ejemplos más completos.
4. Adaptar a la plantilla los documentos que lo necesiten sin alterar su significado.
5. **Corregir enlaces:** con el mapa `ruta vieja → ruta nueva`, actualiza todos los enlaces relativos en los `.md` y referencias en el código. Si un enlace apuntaba a una sección de un archivo dividido, apúntalo al archivo nuevo.
6. Reescribir el índice de `AGENTS.md` (o `CLAUDE.md`) según [`references/indice.md`](references/indice.md), conservando el resto del archivo intacto.
7. Copilot:
   - Sincroniza `## Docs` de `.github/copilot-instructions.md` con `AGENTS.md` usando enlaces `../docs/...`.
   - Corrige los `applyTo` aprobados.
   - En los `.instructions.md` que copiaban una convención, reemplaza la copia por un enlace (`../../docs/...`) y una línea de resumen.

### 4. Verificar

- **Enlaces rotos:** comprueba que cada enlace relativo de los `.md` tocados apunte a un archivo existente. Corrige cualquiera que falle antes de cerrar.
- **Cobertura:** confirma que cada sección de cada archivo origen está en algún destino o fue descartada con aprobación del usuario.
- **Índice:** cada archivo de `docs/` aparece una sola vez y no hay enlaces rotos.
- **Copilot:** `.github/copilot-instructions.md` está en su ruta exacta (si aplica), su índice coincide con `AGENTS.md`, cada `applyTo` coincide con al menos un archivo del repo y todos los archivos en `.github/instructions/` terminan en `.instructions.md`.

### 5. Cerrar

Resume para el usuario:
- cuántos archivos fueron movidos, divididos, fusionados y borrados,
- las contradicciones resueltas y cómo se decidieron,
- lo que quedó fuera de alcance o pendiente,
- un mensaje de commit sugerido (`docs: reorganiza la documentación en docs/<categoría>`). **No hagas el commit salvo que el usuario lo pida.**

## Examples

Tabla de propuesta generada en el paso 2 antes de aplicar cambios:

```markdown
| Origen | Acción | Destino | Nota |
|---|---|---|---|
| `GUIDELINES.md` | dividir | `docs/testing/object-mothers.md`, `docs/backend/errores.md` | 2 convenciones mezcladas |
| `docs/tests.md` | fusionar | `docs/testing/object-mothers.md` | duplica la sección "mothers" |
| `copilot-instruction.md` | renombrar | `.github/copilot-instructions.md` | ruta incorrecta: Copilot no lo lee |
| `.github/instructions/react.instructions.md` | corregir applyTo | — | `src/**/*.jsx` sin matches; el repo usa `.tsx` |
```

## Limitations

- No usar para documentar una sola convención nueva a partir de una corrección (usa `create-doc`).
- No modifica documentación orientada a usuarios finales (`README.md` público, `CHANGELOG.md`, `LICENSE`, documentación de API generada ni ADRs fechados).
- Nunca ejecuta cambios destructivos ni commits sin aprobación explícita del usuario.

## Troubleshooting

- **Error: Hay cambios sin commitear en los `.md` al ejecutar `git status`.**
  - *Causa:* El árbol de trabajo tiene ediciones locales que se mezclarían con la reorganización.
  - *Solución:* Detente y pide al usuario que haga commit o `git stash` antes de continuar.
- **Error: Un glob `applyTo` en `.github/instructions/*.instructions.md` no coincide con ningún archivo.**
  - *Causa:* La extensión o estructura de carpetas del proyecto cambió (por ejemplo, migración de `.jsx` a `.tsx`).
  - *Solución:* Propón el glob corregido en la tabla de acciones y verifica las coincidencias en el paso 4.
- **Error: Dos documentos definen reglas contradictorias sobre el mismo tema.**
  - *Causa:* Convenciones antiguas y nuevas convivieron sin limpieza previa.
  - *Solución:* Presenta ambas versiones y su ubicación al usuario para que decida cuál conservar; nunca resuelvas contradicciones por tu cuenta.
