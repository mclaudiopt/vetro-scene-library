# Contribuir com cenas

Obrigado. Uma cena é um conjunto de dados que o Notification Center desenha. **O validador (`node tools/validate.js`) recusa tudo o que estiver fora das regras abaixo**; o CI corre o mesmo validador, e uma pessoa revê o pedido.

## Passos
1. Criar `scenes/<tipo>/<nome>/` com `scene.json` e `meta.json`. Tipos: `golo`, `noticias`, `tempo`, `portao`, `lembrete`, `geral`. O nome tem 3 a 40 caracteres `a-z 0-9 -` e é igual ao da pasta.
2. `node tools/make-thumbnails.js` (gera `thumbnail.svg`), `node tools/build-index.js` (gera `index.json`), `node tools/validate.js` e `node --test tests/`.
3. Abrir o pedido com as três pastas e o `index.json` atualizado.

## `meta.json` (todas as chaves obrigatórias, nenhuma a mais)
`name`, `kind` (iguais à pasta), `author` (nome ou utilizador público, 1 a 40 caracteres), `version` (`x.y.z`), `license` (`CC0-1.0` ou `MIT`), `description` (até 200 caracteres), `formatVersion` (`1`), `placeholders` (lista exata dos marcadores e condições que a cena usa), `sampleFictional` (`true`), `sample` (dados inventados que preenchem todos os marcadores).

## Regras (verificadas automaticamente)
- **Só dados JSON.** Nada de código, scripts, marcação, nomes de ficheiros nem caminhos locais (`C:\...`, `..`, `file:`, `data:`). Chaves desconhecidas são recusadas.
- **Imagens só por `image`, `image2`, `image3`.** Um elemento `img` tem `"src": "image"` (ou `image2`, `image3`); o endereço vem do Shard em tempo de execução. **Nenhum endereço (`http://`, `https://`, `//`) na cena nem no exemplo.** No máximo 3 imagens.
- **Proibido guardar logótipos, fotografias ou marcas.** Nenhum ficheiro de imagem ou binário no repositório (a única imagem permitida é a `thumbnail.svg` gerada, que só tem caixas, texto e quadrados cinzentos).
- **Só dados fictícios:** equipas, nomes, cidades e notícias inventados. Nada de clubes, ligas, canais, patrocinadores ou marcas reais (o validador tem uma lista de palavras proibidas como rede de segurança; a revisão é a verificação a sério).
- **Sem dados pessoais:** emails, telefones, números longos, endereços IP.
- **Limites da cena iguais aos do NC:** até 40 elementos, 3 imagens, 12 elementos animados, 4096 bytes (cena preenchida com o `sample`), texto de 1 a 32 caracteres, cores com 6 dígitos hexadecimais, tudo dentro da área e do ecrã de 1920×1080. Um modelo não pode ter mais de 40 elementos em bruto. Nada é corrigido: o que passa dos limites é recusado.
- **Licença e autor obrigatórios.** Só `CC0-1.0` ou `MIT`.
- **Miniatura gerada** a partir do `sample` (não editar à mão; fica "desatualizada" e é recusada).
- **Sem valores a mais no `sample`:** cada valor tem de ser usado pela cena.
- Ficheiros em UTF-8 sem BOM, até 16 KB cada, e só os três ficheiros da entrada.

## O formato da cena
Ver [schema/README.md](schema/README.md). A fonte de verdade do formato é o Notification Center, não este repositório: se o NC mudar, a cópia em `schema/` é atualizada primeiro e só depois as cenas.

## Revisão
Cada pedido é revisto por uma pessoa. A validação automática não prova que uma cena é boa nem que os dados são mesmo inventados; quem revê confirma isso e que a cena tem bom aspeto numa TV.
