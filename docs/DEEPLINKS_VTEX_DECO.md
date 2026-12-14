# Deeplinks em lojas VTEX + Deco

Este guia vale para apps Eitri Shopping de lojas VTEX cujo site roda na Deco (FastStore ou deco.cx) e que usam o addon **`eitri-shopping-addons-deeplink-resolver-deco`** como resolvedor de deeplinks. Ele complementa a [documentação de deeplinks da Eitri](https://docs.eitri.tech/pt/eitri-shopping/deeplinks/): os formatos por esquema são os mesmos da aba VTEX, e o addon aceita também a URL do site como deeplink.

Os exemplos usam a New Balance Brasil como loja de referência:

- esquema do app: `newbalance://`
- domínio do site: `https://www.newbalance.com.br`

Troque pelo esquema e pelo domínio da sua loja.

## Como funciona

Todo deeplink (push, App Link / Universal Link, QR code, link de campanha) chega ao addon, que decide qual tela do app abrir. Existem duas formas de link:

| Forma | Exemplo | Quando usar |
|---|---|---|
| Esquema do app | `newbalance://product/slug/<slug>` | push e campanhas em que o link só existe dentro do app |
| URL do site | `https://www.newbalance.com.br/<slug>/p` | push, e-mail, SMS, redes sociais. Com o app instalado abre o app, sem o app abre o site |

**Recomendação para o time de marketing:** sempre que a página existir no site, use a URL do site. Ela funciona no app e fora dele, e o app abre a mesma página que o cliente veria no site.

Parâmetros `utm_*` (e `utmi_*`) em qualquer link, inclusive no esquema, são gravados no carrinho da VTEX (`marketingData`) com regra de último clique. O pedido feito no app fica atribuído à campanha do link.

## Ações

Em cada ação: o formato por esquema, a URL do site equivalente, exemplos e limites. `prefixo` é o esquema do seu app.

O addon decide o destino e entrega os parâmetros. Quem desenha a tela é o app da loja: os detalhes abaixo (apelidos de telas da conta, adoção do carrinho, página do site no app) são os do app de referência da New Balance. Confira com o time de desenvolvimento da sua loja.

### Abrir Produto

| | Formato |
|---|---|
| Esquema | `prefixo://product/id/{product_id}` ou `prefixo://product/slug/{product_slug}` |
| URL do site | `https://www.loja.com.br/{product_slug}/p` |

```
newbalance://product/id/1348276
newbalance://product/slug/tenis-new-balance-infinion-1080-v15-masculino-1348276
https://www.newbalance.com.br/tenis-new-balance-infinion-1080-v15-masculino-1348276/p
```

- Use o ID do produto, não o do SKU.
- No esquema, o slug vai sem o `/p` final. Na URL do site, com `/p`.

### Abrir Vitrine (PLP)

| | Formato |
|---|---|
| Esquema | `prefixo://category/{caminho}?filter={filtros}&order={ordenação}` |
| URL do site | `https://www.loja.com.br/{caminho}?filter.{chave}={valor}&order={ordenação}` |

```
newbalance://category/feminino
newbalance://category/corrida?filter=%7B%22cor%22%3A%22preta%22%7D&order=OrderByPriceASC
https://www.newbalance.com.br/lancamentos
https://www.newbalance.com.br/corrida?filter.tamanho=37&order=OrderByPriceASC
```

- `{caminho}` é o caminho da página no site: categoria, coleção ou qualquer página de listagem criada no CMS (por exemplo `/lancamentos`, `/sale`).
- No esquema, `filter` é um JSON codificado (`{"cor":"preta"}` vira `%7B%22cor%22%3A%22preta%22%7D`). Cada chave pode ter um valor ou uma lista.
- Na URL do site, filtros seguem a convenção do site: `filter.<chave>=<valor>`, um por filtro.
- O addon também aceita `prefixo://catalog/{chave}/{valor}/...` para abrir uma vitrine por facets do Intelligent Search (por exemplo `catalog/category-1/feminino/genero/feminino`), com `title`, `order` e `filter.<chave>` opcionais.
- Ordenações aceitas: veja [Ordenação](#ordenação).

### Abrir Busca

| | Formato |
|---|---|
| Esquema | `prefixo://search/{termo}?filter={filtros}&order={ordenação}` |
| URL do site | `https://www.loja.com.br/s?q={termo}&sort={ordenação}` |

```
newbalance://search/1080
newbalance://search/tenis%20corrida?order=OrderByPriceASC
https://www.newbalance.com.br/s?q=1080
```

- O termo vai codificado (`tenis corrida` vira `tenis%20corrida`).
- Para a URL `/s?q=` funcionar com o addon 1.6, a remote config precisa da entrada `/s?` no `deeplinkMap` (veja [Configuração](#configuração)).

### Abrir Carrinho

| | Formato |
|---|---|
| Esquema | `prefixo://cart` ou `prefixo://cart/{orderFormId}` |
| URL do site | `https://www.loja.com.br/checkout` ou `https://www.loja.com.br/checkout/#/cart` |

```
newbalance://cart
newbalance://cart/0123456789abcdef0123456789abcdef
https://www.newbalance.com.br/checkout/#/cart
```

- Com `orderFormId` (32 caracteres hexadecimais), o app adota aquele carrinho. Ele substitui o carrinho atual do cliente: use só em recuperação de carrinho.
- O checkout web (`/checkout`, `#/payment`) sempre abre o carrinho do app. A confirmação de pedido (`/checkout/orderPlaced`) abre Meus Pedidos.
- Carrinho compartilhado do Sales App (`/api/io/_v/share/{código}`) só abre no app com o `pageResolverUrl` configurado. Sem ele, abre no navegador do app.

### Abrir Perfil

| | Formato |
|---|---|
| Esquema | `prefixo://account` |
| URL do site | `https://www.loja.com.br/account` ou `https://www.loja.com.br/login` |

```
newbalance://account
https://www.newbalance.com.br/account
```

- Cliente sem login vê a tela de entrar do app.

### Abrir Home

| | Formato |
|---|---|
| Esquema | `prefixo://home` |
| URL do site | `https://www.loja.com.br/` |

```
newbalance://home
https://www.newbalance.com.br/
```

- Push sem deeplink também abre a home.

### Abrir Browser/URL

| | Formato |
|---|---|
| Esquema | `prefixo://webview/{url}` (navegador do aparelho) ou `prefixo://webview/inapp/{url}` (navegador dentro do app) |
| URL do site | qualquer URL de outro domínio |

```
newbalance://webview/inapp/https%3A%2F%2Fwww.newbalance.com.br%2Fnossas-lojas
newbalance://webview/https%3A%2F%2Fwww.instagram.com%2Fnewbalancebrasil
```

- A URL vai codificada.
- Para forçar uma página do próprio site a abrir no navegador, use `forceWeb` no `deeplinkMap`.
- Página do site que o app não tem (por exemplo uma landing page com um componente que só existe no site) abre no navegador do app, com a URL do site.

### Abrir Favoritos

| | Formato |
|---|---|
| Esquema | `prefixo://account/favorites` |
| URL do site | `https://www.loja.com.br/wishlist` ou `https://www.loja.com.br/account#/wishlist` |

```
newbalance://account/favorites
https://www.newbalance.com.br/wishlist
```

- Também aceita `account/favoritos` e `account/wishlist`.
- Cliente sem login vê o botão de entrar da tela de favoritos e volta para a lista depois do login.

### Abrir Meus Pedidos

| | Formato |
|---|---|
| Esquema | `prefixo://account/orderlist` |
| URL do site | `https://www.loja.com.br/account#/orders` (também `/api/io/account#/orders`) |

```
newbalance://account/orderlist
https://www.newbalance.com.br/account#/orders
```

- Também aceita `account/orders` e `account/pedidos`.
- Abre a lista. O detalhe de um pedido específico ainda não tem deeplink (veja [Limitações](#limitações-conhecidas)).

### Abrir Páginas da Conta (Favoritos, Pedidos e outras)

| | Formato |
|---|---|
| Esquema | `prefixo://account/{tela}` |
| URL do site | `https://www.loja.com.br/account#/{seção}` (`orders`, `wishlist`) |

```
newbalance://account/favorites
newbalance://account/orderlist
newbalance://account/EditProfile
```

- `{tela}` é o nome de uma tela do app de conta (sem diferença entre maiúsculas e minúsculas). Peça a lista ao time de desenvolvimento da loja.
- Tela que o app não tem (por exemplo `our_stores`) abre a home da conta.
- Parâmetros da query seguem para a tela (`account/{tela}?chave=valor`).

### Abrir Coleção

| | Formato |
|---|---|
| Esquema | `prefixo://collection?filter={id_da_coleção}&order={ordenação}` |
| URL do site | a página do site que lista a coleção (veja [Abrir Vitrine](#abrir-vitrine-plp)) |

```
newbalance://collection?filter=208
newbalance://collection?filter=208&order=OrderByReleaseDateDESC&title=Cole%C3%A7%C3%A3o%201080
```

- O ID da coleção é numérico. `filters=` também funciona.
- `title` (opcional) define o título da tela. `filter.<chave>=<valor>` soma filtros à coleção.
- Em lojas Deco, prefira o caminho da página no site: ela traz o banner, o título e a ordenação que o time configurou no CMS.

### Abrir Landing Page

| | Formato |
|---|---|
| Esquema | `prefixo://landingpage/{caminho}` |
| URL do site | `https://www.loja.com.br/{caminho}` |

```
newbalance://landingpage/calendario-nb
https://www.newbalance.com.br/calendario-nb
```

- Em lojas Deco, a landing page é uma página do CMS da Deco, não do CMS da VTEX. O nome é o caminho da página no site.
- Página com algum componente que o app ainda não tem abre no navegador do app.

## Ordenação

Valores aceitos em `order` (esquema) e em `order` ou `sort` (URL do site):

| Valor | Ordem |
|---|---|
| `OrderByScoreDESC` | relevância |
| `OrderByPriceASC` | menor preço |
| `OrderByPriceDESC` | maior preço |
| `OrderByTopSaleDESC` | mais vendidos |
| `OrderByReleaseDateDESC` | lançamentos |
| `OrderByBestDiscountDESC` | maior desconto |

`OrderByNameASC`, `OrderByNameDESC` e `OrderByReviewRateDESC` só funcionam se o site da loja tiver essas ordenações. Na New Balance a vitrine abre por relevância.

## Push

O deeplink vai no campo `deeplink` dos dados da notificação. Ele aceita o esquema ou a URL do site:

```json
{
  "notification": {
    "title": "Lançamento 1080v15",
    "body": "Chegou o novo 1080. Confira!"
  },
  "data": {
    "deeplink": "https://www.newbalance.com.br/lancamentos?utm_source=push&utm_medium=app&utm_campaign=lancamento-1080"
  }
}
```

```json
{
  "data": {
    "deeplink": "newbalance://account/favorites?utm_source=push&utm_campaign=favoritos-dezembro"
  }
}
```

Formato alternativo, por ação (sem `deeplink`): `action` (`product`, `category`, `collection`, `search` ou `brand`), `value` e, opcional, `title`. Chaves `utm_*` nos dados da push também são gravadas.

```json
{
  "data": {
    "action": "search",
    "value": "1080",
    "utm_source": "push",
    "utm_campaign": "busca-1080"
  }
}
```

Push sem `deeplink` e sem `action` abre a home.

## Configuração

O addon lê a remote config do ambiente (Console Eitri > Aplicativos > seu app > Seus ambientes > Configurar > Configurações customizadas).

```json
{
  "deeplinkResolver": { "slug": "deeplink-resolver" },
  "sitePages": { "enabled": true },
  "deeplink": {
    "deeplinkMap": [
      { "path": ["/login", "/account"], "slug": "account", "params": {} },
      { "path": ["/s?"], "slug": "home", "params": { "route": "Search" } },
      { "path": ["/nossas-lojas"], "forceWeb": "https://www.newbalance.com.br/nossas-lojas" }
    ]
  }
}
```

| Chave | Para que serve |
|---|---|
| `deeplinkResolver.slug` | Eitri-App que resolve os deeplinks. Para lojas Deco: o alias `deeplink-resolver` apontando para `eitri-shopping-addons-deeplink-resolver-deco` (a Eitri configura o alias), ou o slug direto. A revisão do addon precisa estar publicada no ambiente. |
| `sitePages.enabled` | Com `true`, toda URL do domínio da loja (e `category/`, `landingpage/` do esquema) vai inteira para o app da home, que abre a mesma página do site. Requer addon 1.7.0 ou maior e um app que renderize as páginas do site. Sem a entrada, o addon adivinha a vitrine pelo caminho (comportamento da 1.6). O formato anterior, `deeplinkResolver.sitePages: "app"`, continua aceito. |
| `deeplinkResolver.pageResolverUrl` | Opcional. URL de um serviço que responde, por caminho, qual vitrine a página do site configura (`.../{path}.json`). Também abre o carrinho compartilhado do Sales App. Detalhes em `docs/DEEPLINK.md` deste repositório. |
| `deeplink.deeplinkMap` | Regras por trecho de URL, avaliadas antes das regras padrão. `path`: trechos procurados na URL. `slug`: Eitri-App a abrir, que recebe a URL em `deeplink` mais os `params`. `forceWeb`: `true` abre a própria URL no navegador, uma URL abre essa URL. |

A alteração da remote config vale na hora. Valide o JSON antes de salvar e teste no ambiente de desenvolvimento antes de produção.

### App Links e Universal Links

Para a URL do site abrir o app, o domínio precisa publicar:

- Android: `https://www.loja.com.br/.well-known/assetlinks.json`, com o pacote e a impressão SHA-256 do certificado de cada build que deve abrir o link.
- iOS: `https://www.loja.com.br/.well-known/apple-app-site-association`, com o app ID e os caminhos.

A Eitri fornece o conteúdo. Em lojas Deco os arquivos são servidos pelo próprio site.

## Ordem de resolução

URL do site (`https://...`):

1. Links de loja de aplicativos fecham o resolvedor.
2. Raiz do domínio abre a home.
3. Caminho terminado em `/p` abre o produto.
4. Regras do `deeplinkMap`.
5. Com `sitePages.enabled`: URL do domínio da loja vai inteira para a home do app.
6. Com `pageResolverUrl`: vitrine configurada na página do site, redirecionamentos e carrinho compartilhado.
7. Landing page do CMS da VTEX com aquele nome.
8. Sem nada acima: cada trecho do caminho vira um nível de categoria.
9. URL de outro domínio abre no navegador.

Esquema (`prefixo://...`):

1. `home`, `cart`, `account`.
2. Regras do `deeplinkMap`.
3. `product/id`, `product/slug`.
4. Com `sitePages.enabled`: `category/` e `landingpage/` viram o caminho do site.
5. `collection`, `catalog`, `category`, `webview`, `search`, `landingpage`.
6. Com `sitePages.enabled`: caminho sem prefixo conhecido (`prefixo://lancamentos`) vira página do site.
7. Landing page do CMS da VTEX com aquele nome.

## Publicar uma nova versão do addon

1. Altere o código em `eitri-tech/eitri-shopping-addons-deeplink-resolver-deco` e rode os testes: `node --test tests/*.test.mjs` (Node 22.15 ou maior).
2. Suba `version` e `messageVersion` em `eitri-app.conf.js`.
3. Abra o PR. Ao entrar na `main`, a action "Verificar e Publicar Versões" roda `eitri push-version` e publica a revisão no ambiente de desenvolvimento configurado na action.
4. Para cada app de loja que usa o addon, publique a nova revisão no ambiente `dev` do app (Console Eitri ou `eitri publish -e <id do ambiente>`), teste os deeplinks da loja e só então publique em `prod`.
5. Recurso novo que depende de chave na remote config (por exemplo `sitePages`) só liga quando a chave é adicionada ao ambiente. Sem a chave, o comportamento anterior continua.

## Limitações conhecidas

- **`sitePages` ainda não publicado.** O modo chega na versão 1.7.0 do addon. Até lá:
  - URL do site com `filter.<chave>=` abre uma vitrine só com esses filtros, sem o caminho da página.
  - Nas demais URLs do site, a query some antes de chegar ao app: a ordenação (`order`, `sort`) e o `orderFormId` de recuperação de carrinho se perdem. As UTMs são gravadas antes, então a atribuição continua certa.
- **Detalhe de pedido.** Não há deeplink para um pedido específico. `account/orders/{id}` abre a home da conta e `/account#/orders/{id}` abre a lista de pedidos.
- **App Links no build de desenvolvimento.** O build de desenvolvimento do Android tem outro pacote (por exemplo com sufixo `.dev`) e outro certificado. Enquanto ele não estiver no `assetlinks.json` do site, links `https://` abrem o navegador nesse build. Para testar, use o esquema de desenvolvimento do app ou o QR code do Eitri Play.
- **Carrinho compartilhado do Sales App** depende do `pageResolverUrl`.
- **Ordenações por nome e por avaliação** dependem de o site da loja oferecê-las.
