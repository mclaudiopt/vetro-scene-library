# Biblioteca de cenas para o Notification Center (esqueleto local)

> **Estado:** esqueleto local, **não publicado**. Sem remoto, sem commit, sem GitHub. Publicar é uma decisão do Marcelo (ver "Publicar mais tarde").

## O que é
Cenas prontas (golo, notícias, tempo, portão, lembrete…) para o **Notification Center (NC)** da Vetro. Uma cena é **só dados (JSON)**: uma área no ecrã e uma lista limitada de caixas, textos e imagens. O NC é um hub genérico: valida e desenha o que recebe. Quem escolhe a cena e preenche os dados é o Shard (NEWS, tempo, portão…).

Cada entrada é um **modelo**: uma cena com marcadores `{{...}}` (por exemplo `{{left.short}}`, `{{label|24}}`, que corta em 24 caracteres) e, em alguns elementos, `"if": "left.hl"` (só aparece se o valor existir) ou `"if": "!left.hl"`. O Shard preenche os marcadores com dados reais **em tempo de execução**; as imagens vão pelos campos `image`, `image2`, `image3` do pedido (endereços descarregados pelo hub), nunca guardadas aqui.

## Como está organizado
```
scenes/<tipo>/<nome>/
    scene.json       a cena com marcadores
    meta.json        nome, tipo, autor, versão, licença, descrição, marcadores usados, dados fictícios de exemplo
    thumbnail.svg    miniatura gerada a partir dos dados fictícios (não se escreve à mão)
index.json           lista de todas as entradas com SHA-256 por ficheiro e por entrada (gerado)
schema/              cópia do esquema e do validador do formato (ver schema/README.md)
tools/               validar, gerar índice, gerar miniaturas
tests/               testes do validador e do gerador do índice (cenas boas e más)
.github/workflows/   validação para CI (escrita, NÃO ativa)
```
Tipos: `golo`, `noticias`, `tempo`, `portao`, `lembrete`, `geral`.

## Exemplos (todos com dados inventados)
| Entrada | O que é |
|---|---|
| `golo/canto-classico` | marcador no canto com relógio e linha de evento; o lado que marcou cresce, o emblema salta |
| `golo/barra-intervalo` | barra inferior com os dois clubes, resultado e fase (intervalo, fim) |
| `noticias/faixa-simples` | uma linha de texto numa faixa em baixo |
| `noticias/painel-manchete` | painel no canto superior direito com origem, hora e manchete em duas linhas |
| `lembrete/lembrete-canto` | cartão no canto inferior direito, cor a pulsar |
| `tempo/tempo-canto` | tempo atual com ícone, temperatura, local e barra de aviso opcional |

## Como usar
Precisa de Node 18 ou mais recente. Sem dependências.
```powershell
node tools/validate.js                 # regras de contribuição em todas as entradas e no repositório
node tools/make-thumbnails.js          # (re)gera as miniaturas; com --check só verifica
node tools/build-index.js              # (re)gera index.json; com --check só verifica
node --test tests/                     # testes
npm run ci                             # tudo o que o CI faz
```
Para usar uma cena num Shard: ler `index.json`, escolher a entrada, verificar o SHA-256, preencher os marcadores com `fill()` (em `schema/template.js`) e enviar a cena ao hub. **A importação ainda não existe** (ver "Por decidir").

## Como contribuir
Ler o [CONTRIBUTING.md](CONTRIBUTING.md). Em resumo: só dados JSON, dados fictícios, sem logótipos nem marcas, sem dados pessoais, licença e autor obrigatórios; o validador recusa o resto.

## Licença
[LICENSE](LICENSE): código e documentação em MIT; cada cena declara a sua licença (CC0-1.0 ou MIT) no `meta.json`.

## Decisões (2026-12-04)
1. **Importar:** vive no hub, como arquivo genérico de cenas: o Shard escolhe por identificador (por exemplo `golo/canto-classico`) e envia os dados; o hub volta a validar a cena ao desenhar.
2. **Assinatura:** o `index.json` é assinado como o catálogo do Vetro antes de um Shard confiar nele (a fazer quando o catálogo definir o formato da assinatura).
3. **Direitos de autor:** o `LICENSE` continua com "Contributors" até o Marcelo indicar o titular (não se inventa).
4. **Versão do formato:** a do Notification Center 0.31.3 (a instalada nas TVs).

## Estado
Publicado em https://github.com/mclaudiopt/vetro-scene-library (2026-12-04). Falta ativar a proteção do ramo principal com revisão obrigatória antes de abrir contribuições.
