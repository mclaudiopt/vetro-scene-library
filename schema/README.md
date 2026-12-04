# Formato da cena (cópia para validar contribuições)

**A fonte de verdade do formato é o Notification Center (hub), não este repositório.** Esta pasta guarda uma **cópia** para validar entradas sem precisar do hub:

| Ficheiro | O que é |
|---|---|
| `FORMAT.json` | versão do formato (`1`), de onde foi copiado e os limites |
| `scene.js` | validador estrito da cena (o hub verifica com as mesmas regras; nada é corrigido) |
| `template.js` | preenche `{{marcadores}}` e `"if"` e valida a cena resultante |
| `scene.schema.json` | JSON Schema 2020-12 (não diz tudo: elemento dentro da área, área no ecrã, 3 imagens, 12 animados e 4096 bytes verifica o `scene.js`) |

- **Versão do formato: 1** (`"v": 1` na cena; outro valor é recusado).
- **Origem da cópia (2026-12-03):** protótipo `nc-prova-marcador` (`scene.js`, `template.js`, `scene.schema.json`). O renderizador passa para o NC 0.31.0 (em curso, não lançado): **quando o NC fechar o formato, voltar a copiar daqui os três ficheiros e atualizar `FORMAT.json`**. Se a versão do formato subir, as entradas mudam de `formatVersion` e o índice é regenerado.
- Não editar `scene.js`, `template.js` nem `scene.schema.json` aqui: corrigir no NC e copiar.
- Limites: 40 elementos, 3 imagens (`image`, `image2`, `image3`), 12 elementos animados, 4096 bytes, texto de 1 a 32 caracteres, cores com 6 hexadecimais, ecrã 1920×1080, margem até 200.
- Elementos: `box`, `text`, `img`; opções `until`, `pulse`, `anim` (`pop`, `bounce`, `slide`).
