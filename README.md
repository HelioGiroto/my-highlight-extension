# Destaques Coloridos

Extensão para navegador que destaca trechos de texto em **8 cores** e salva tudo separado por cor. Você pode renomear cada cor com um **tema/assunto** (ex.: "Estudar", "Revisar"), copiar os destaques para a área de transferência e limpar quando quiser.

## Funcionalidades

- Destaca qualquer texto selecionado em uma das 8 cores (Amarelo, Verde, Ciano, Azul, Roxo, Rosa, Vermelho, Laranja).
- **Dois botões**:
  - Ícone na **barra de ferramentas**: destaca a seleção com a cor ativa (mostra um badge com a quantidade de destaques).
  - Ícone na **barra de endereços** (junto à URL): abre o popup.
- **Popup** com:
  - Paleta de cores (clique numa cor para destacar a seleção com ela e defini-la como cor ativa).
  - Renomear as cores em temas (ex.: dar o nome de um assunto a cada cor).
  - Lista dos destaques da página agrupados por tema.
  - Botão **Copiar destaques** (formato `[TEMA]` + itens).
  - Botões **Limpar página** e **Resetar tudo** (com confirmação em dois cliques).
- Remoção individual: passe o mouse sobre um destaque e clique no `×`.
- Os destaques são **salvos** (`browser.storage.local`) e restaurados ao recarregar a página, mesmo após fechar o navegador.
- Funciona em sites (`http`/`https`) e em arquivos locais (`file://`).


## Como usar

**Firefox** (dois botões):
1. Selecione um texto na página.
2. Clique no **ícone da barra de ferramentas** para destacar com a cor ativa.
3. Ou clique no **ícone da barra de endereços** para abrir o popup e escolher a cor, renomear temas, copiar ou limpar.

**Chrome** (um botão):
1. Selecione um texto na página.
2. Clique no **ícone da extensão** na barra para abrir o popup.
3. Clique em **"Destacar seleção (cor ativa)"** — ou clique numa cor para destacar com ela.

---

*1- Selecione o texto e clique no botão da extensão*
![1- Selecione o texto e clique no botão da extensão](1.png)

*2- Mude o nome dos temas que você quer definir*
![2- Mude o nome dos temas que você quer definir](2.png)

*3- Copie para a área de transferência*
![3- Copie para a área de transferência](3.png)

*4- Cole onde quiser*
![4- Cole onde quiser](4.png)


## Estrutura do projeto

```
extensao_highlight/
├── manifest.json      # Firefox (Manifest V2)
├── background.js      # Firefox: botão de destacar, badge, botão do popup
├── content.js         # Script injetado nas páginas (destacar, salvar, restaurar)
├── content.css        # Estilos dos destaques e botão de remover
├── popup.html         # Página do popup (Firefox)
├── popup.css          # Estilos do popup
├── popup.js           # Lógica do popup (cores, temas, lista, copiar, limpar)
├── chrome/            # Versão para Chrome (Manifest V3)
│   ├── manifest.json  # Chrome: Manifest V3 (uses "action", service worker)
│   ├── background.js  # Chrome: service worker (namespace chrome.*)
│   ├── content.js     # Chrome: mesmo script com shim browser = chrome
│   ├── content.css    # (igual à raiz)
│   ├── popup.html     # Chrome: inclui botão "Destacar seleção"
│   ├── popup.css      # (igual à raiz)
│   └── popup.js       # Chrome: mesmo script com shim browser = chrome
└── icons/             # Ícones 16/32/48/128
```

## Instalação no Firefox

### Carregar temporariamente (desenvolvimento)

1. No Firefox, abra `about:debugging#/runtime/this-firefox`.
2. Clique em **Carregar Extensão Temporária**.
3. Selecione o arquivo `manifest.json` desta pasta.
4. **Atenção:** depois de carregar (ou atualizar) a extensão, **recarregue a página** que vai usar, senão o script não é injetado nas abas já abertas.
5. Para usar em arquivos locais (`file://`, ex.: `file:///Users/voce/Downloads/estudo.md`), o Firefox bloqueia por padrão o acesso a arquivos. Faça **na ordem**:
   1. **Remova e carregue de novo** a extensão em `about:debugging#/runtime/this-firefox` — clique em **Remover** (não só "Recarregar") e depois **Carregar Extensão Temporária** → `manifest.json`. A mudança de permissões só vale depois de recarregar a extensão.
   2. **Libere o acesso a arquivos**: em `about:addons` → **Extensões** → **Destaques Coloridos** → **⋮** (menu) → **Gerenciar** → em permissões, marque **"Permitir acesso a arquivos"** (Access file URLs).
   3. **Recarregue a aba do arquivo** (`Cmd+R`) e use normalmente.

   > Para verificar se o script foi injetado: ao abrir o arquivo local, o **ícone do popup na barra de endereços** deve aparecer e o **badge** com o número de destaques deve contar ao marcar. Se o ícone/badge não aparecerem, o acesso a `file://` ainda não foi liberado.

> A extensão temporária é removida quando o Firefox fecha. Para reinstalar, repita o processo.

### Publicar na AMO (instalação permanente)

1. Empacote os arquivos num `.zip` com o `manifest.json` na raiz do zip (sem pasta externa).
2. Valide com a Mozilla:
   ```bash
   npx web-ext lint
   npx web-ext build
   ```
3. Envie em [addons.mozilla.org/developers](https://addons.mozilla.org/developers/).

## Instalação no Chrome

A versão para Chrome fica na pasta **`chrome/`** (Manifest V3, com service worker). O Chrome não roda mais Manifest V2, por isso há pastas separadas.

### Carregar descompactada (desenvolvimento)

1. Abra `chrome://extensions`.
2. Ative o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** (Load unpacked).
4. Selecione a pasta **`chrome/`** (a que contém o `manifest.json` MV3).
5. **Atenção:** depois de carregar (ou atualizar), **recarregue a página** que vai usar, senão o script não é injetado nas abas já abertas.
6. Para usar em arquivos locais (`file://`): em `chrome://extensions`, no card da extensão, ative **"Permitir acesso a URLs de arquivo"** (Allow access to file URLs).

> Diferença no Chrome: há **um único botão** na barra (Manifest V3 não tem `page_action`). O clique abre o popup, e dentro dele existe o botão **"Destacar seleção (cor ativa)"**.

### Publicar na Chrome Web Store

1. Empacote o conteúdo da pasta `chrome/` num `.zip` (com o `manifest.json` na raiz).
2. Envie em [chrome.google.com/webstore/devconsole](https://chrome.google.com/webstore/devconsole) (conta de desenvolvedor custa US$ 5, taxa única).


## Permissões

- `storage` — salvar destaques e configurações.
- `tabs` — identificar a página ativa para o popup.
- `http://*/*`, `https://*/*`, `file://*/*` — injetar o script de destaque nas páginas.

## Notas e limitações

- A restauração usa a posição do texto no DOM; se a página mudar muito entre visitas, os destaques antigos podem não ser localizados (há um fallback por texto).
- Arquivos `.md` são exibidos pelo Firefox como texto puro; o destaque funciona normalmente.
