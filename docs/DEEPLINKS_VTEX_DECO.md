# Deeplinks em lojas VTEX + Deco

Este guia vale para apps Eitri Shopping de lojas VTEX cujo site roda na Deco e que usam o addon `eitri-shopping-addons-deeplink-resolver-deco` como deeplink resolver. Ele complementa a [documentação de deeplinks da Eitri](https://docs.eitri.tech/pt/eitri-shopping/deeplinks/): as ações por prefixo são as mesmas da aba Vtex. A diferença é que o addon também aceita a URL do site como deeplink.

## Requerimentos

- Addon `eitri-shopping-addons-deeplink-resolver-deco` publicado no ambiente do app e configurado no `deeplinkResolver` (veja [Configuração](#configuração)).
- Para a URL do site abrir o app: Universal Links (iOS) e App Links (Android) configurados no domínio da loja (veja [App Links e Universal Links](#app-links-e-universal-links)).

## Estrutura

Duas formas de deeplink levam à mesma tela:

`prefixo`://`ação`?`parametros`

https://`dominio_da_loja`/`caminho`?`parametros`

Onde:

`prefixo` = prefixo utilizado pelo seu app
`dominio_da_loja` = domínio do site da loja

> Sempre que a página existir no site, prefira a URL do site em pushes, e-mails, SMS e redes sociais. Com o app instalado ela abre o app, sem o app abre o site.

Parâmetros `utm_*` (e `utmi_*`) em qualquer deeplink são gravados no carrinho da VTEX (`marketingData`), com regra de último clique.

## Ações suportadas

O addon decide o destino e entrega os parâmetros ao Eitri-App da tela. Detalhes que dependem do app (nomes das telas da conta, apelidos aceitos, comportamento sem login) devem ser confirmados com o time de desenvolvimento da loja.

### Abrir Produto

`prefixo`://product/id/`product_id`
ou
`prefixo`://product/slug/`product_slug`
ou
https://`dominio_da_loja`/`product_slug`/p

Onde:

`prefixo` = prefixo utilizado pelo seu app
`product_id` = id do produto a ser aberto (use o id do produto e não o do sku ou variação)
`product_slug` = slug do produto a ser aberto (você pode obter na url de seu site)

> VTEX: a URL das páginas de produto termina com "/p". No prefixo, remova o "/p", pois ele não faz parte do slug. Na URL do site, mantenha.

Exemplos:

- `myapp://product/id/348764`
- `myapp://product/slug/short-jeans-black`
- `https://www.mywebsite.com.br/short-jeans-black/p`

### Abrir Vitrine (PLP)

`prefixo`://category/`caminho_da_pagina`?filter=`filtros`&order=`ordenação`
ou
https://`dominio_da_loja`/`caminho_da_pagina`?filter.`chave`=`valor`&order=`ordenação`

Onde:

`prefixo` = prefixo utilizado pelo seu app
`caminho_da_pagina` = caminho da página de listagem no site (categoria, coleção ou página criada no CMS da Deco, exemplo: female/jeans)
`filtros` (opcional) = filtros em JSON para considerar na exibição da vitrine
`ordenação` (opcional) = ordem para exibição dos itens (veja [Opções de ordenação](#opções-de-ordenação))

> ATENÇÃO: no prefixo, faça uri encode nos filtros. Exemplo: `{"cor": "preta"}` deve ser enviado como `%7B%22cor%22%3A%20%22preta%22%7D`. Na URL do site, use a convenção do site: um `filter.<chave>=<valor>` por filtro.

> INFO: o addon também aceita `prefixo://catalog/<chave>/<valor>/...` para abrir uma vitrine pelas facets do Intelligent Search, com `title`, `order` e `filter.<chave>` opcionais.

Exemplos:

- `myapp://category/female/jeans`
- `myapp://category/kids/clothes?filter=%7B%22cor%22%3A%20%22preta%22%7D&order=OrderByPriceASC`
- `https://www.mywebsite.com.br/lancamentos`
- `https://www.mywebsite.com.br/female/jeans?filter.tamanho=38&order=OrderByPriceASC`

### Abrir Busca

`prefixo`://search/`termo_buscado`?filter=`filtros`&order=`ordenação`
ou
https://`dominio_da_loja`/s?q=`termo_buscado`&sort=`ordenação`

Onde:

`prefixo` = prefixo utilizado pelo seu app
`termo_buscado` = termo(s) que será(ão) buscado(s)
`filtros` (opcional) = filtros em JSON para considerar na exibição da vitrine
`ordenação` (opcional) = ordem para exibição dos itens (veja [Opções de ordenação](#opções-de-ordenação))

> ATENÇÃO: faça uri encode no termo buscado e nos filtros. Exemplo: "jeans masculino" deve ser enviado como `jeans%20masculino`.

> INFO: até a versão 1.6 do addon, a URL `/s?q=` precisa da entrada `/s?` no `deeplinkMap` (veja [Configuração](#configuração)).

Exemplos:

- `myapp://search/shirts`
- `myapp://search/leather%20jackets?order=OrderByReleaseDateDESC`
- `https://www.mywebsite.com.br/s?q=shirts`

### Abrir Carrinho

`prefixo`://cart/`cart_id`
ou
https://`dominio_da_loja`/checkout/#/cart

Onde:

`prefixo` = prefixo utilizado pelo seu app
`cart_id` (opcional) = `orderFormId` de um carrinho específico (32 caracteres hexadecimais). Quando utilizado, carrega esse carrinho ao invés do carrinho atual do usuário.

> ATENÇÃO: ao usar um `cart_id`, o carrinho atual do usuário é substituído pelo carrinho aberto, SOBRESCREVENDO os itens anteriores.

> INFO: o carrinho compartilhado do Sales App (`/api/io/_v/share/<código>`) só abre no app com o `pageResolverUrl` configurado. Sem ele, abre no navegador do app.

Exemplos:

- `myapp://cart`
- `myapp://cart/0123456789abcdef0123456789abcdef`
- `https://www.mywebsite.com.br/checkout/#/cart`

### Abrir Perfil

`prefixo`://account
ou
https://`dominio_da_loja`/account

Onde:

`prefixo` = prefixo utilizado pelo seu app

Exemplos:

- `myapp://account`
- `https://www.mywebsite.com.br/account`

### Abrir Home

`prefixo`://home
ou
https://`dominio_da_loja`/

Onde:

`prefixo` = prefixo utilizado pelo seu app

> INFO: um push sem deeplink de destino também abre o app na home.

Exemplos:

- `myapp://home`
- `https://www.mywebsite.com.br/`

### Abrir Browser/URL

`prefixo`://webview/inapp/`url`

Onde:

`prefixo` = prefixo utilizado pelo seu app
`url` = endereço a ser aberto
`inapp` (opcional) = se utilizado, abre a URL dentro da webview interna do app ao invés do browser externo

> Faça uri encode na URL. Exemplo: `https://www.mywebsite.com.br/terms` deve ser passado como `https%3A%2F%2Fwww.mywebsite.com.br%2Fterms`.

> INFO: para abrir um site externo, use sempre `webview/`. A URL de outro domínio enviada direto só abre no browser a partir da versão 1.7.0 do addon; até lá ela vira uma vitrine vazia. Para forçar uma página do próprio site a abrir no browser, use `forceWeb` no `deeplinkMap`.

Exemplos:

- `myapp://webview/https%3A%2F%2Fwww.mywebsite.com.br%2Fterms`
- `myapp://webview/inapp/https%3A%2F%2Fwww.mywebsite.com.br%2Fprivacy`

### Abrir Favoritos

`prefixo`://account/favorites
ou
https://`dominio_da_loja`/wishlist

Onde:

`prefixo` = prefixo utilizado pelo seu app

Exemplos:

- `myapp://account/favorites`
- `https://www.mywebsite.com.br/wishlist`

### Abrir Meus Pedidos

`prefixo`://account/orderlist
ou
https://`dominio_da_loja`/account#/orders

Onde:

`prefixo` = prefixo utilizado pelo seu app

Exemplos:

- `myapp://account/orderlist`
- `https://www.mywebsite.com.br/account#/orders`

### Abrir Páginas da Conta (Favoritos, Pedidos e outras)

As páginas do módulo de conta podem ser abertas usando os enums listados no seu módulo/eitri-app de account. Para saber a lista completa de enums disponíveis para seu app, consulte seu time de desenvolvimento.

`prefixo`://account/`page_enum`

Onde:

`prefixo` = prefixo utilizado pelo seu app
`page_enum` = enum listado no seu módulo/eitri-app de account

> INFO: parâmetros da query seguem para a tela (`account/<page_enum>?chave=valor`).

Exemplos:

- `myapp://account/about_us`
- `myapp://account/our_stores`
- `myapp://account/policies`

### Abrir Coleção

`prefixo`://collection?filter=`id_da_coleção`&order=`ordenação`

Onde:

`prefixo` = prefixo utilizado pelo seu app
`id_da_coleção` = id numérico da coleção (`filters=` também funciona)
`ordenação` (opcional) = ordem para exibição dos itens (veja [Opções de ordenação](#opções-de-ordenação))
`title` (opcional) = título da tela

> INFO: em lojas Deco, prefira a URL da página do site que lista a coleção (veja [Abrir Vitrine](#abrir-vitrine-plp)). Ela traz o banner, o título e a ordenação configurados no CMS.

Exemplos:

- `myapp://collection?filter=55678&order=OrderByPriceASC`
- `myapp://collection?filter=55739&order=OrderByBestDiscountDESC&title=Ofertas`

### Abrir Landing Page

`prefixo`://landingpage/`landingpagename`
ou
https://`dominio_da_loja`/`landingpagename`

Onde:

`prefixo` = prefixo utilizado pelo seu app
`landingpagename` = caminho da landing page no site

> INFO: em lojas Deco, a landing page é uma página do CMS da Deco, não do CMS da VTEX. O nome é o caminho da página no site.

Exemplos:

- `myapp://landingpage/ofertasblackfriday`
- `https://www.mywebsite.com.br/ofertasblackfriday`

### Opções de ordenação

Valores aceitos em `order` (prefixo e URL do site) e em `sort` (URL do site):

OrderByScoreDESC: Melhor pontuação primeiro
OrderByPriceDESC: Preço mais ALTO primeiro
OrderByPriceASC: Preço mais BAIXO primeiro
OrderByTopSaleDESC: Mais vendidos primeiro
OrderByReleaseDateDESC: Mais recentes primeiro
OrderByBestDiscountDESC: Melhores descontos primeiro
OrderByNameDESC: Ordem alfabética de Z-A
OrderByNameASC: Ordem alfabética de A-Z
OrderByReviewRateDESC: Melhores avaliações primeiro

> As três últimas só funcionam se o site da loja oferecer essas ordenações.

## Push

O deeplink vai no campo `deeplink` dos dados da notificação, com o prefixo ou a URL do site:

```json
{
  "data": {
    "deeplink": "https://www.mywebsite.com.br/lancamentos?utm_source=push&utm_campaign=lancamentos"
  }
}
```

Formato alternativo, por ação (sem `deeplink`): `action` (`product`, `category`, `collection`, `search` ou `brand`), `value` e, opcional, `title`. Chaves `utm_*` nos dados do push também são gravadas.

```json
{
  "data": {
    "action": "search",
    "value": "shirts",
    "utm_source": "push"
  }
}
```

Push sem `deeplink` e sem `action` abre a home.

## Configuração

O addon lê a configuração remota do ambiente (Console Eitri > Aplicativos > seu app > Seus ambientes > Configurar > Configurações customizadas).

```json
{
  "deeplinkResolver": { "slug": "deeplink-resolver" },
  "sitePages": { "enabled": true },
  "deeplink": {
    "deeplinkMap": [
      { "path": ["/login", "/account"], "slug": "account", "params": {} },
      { "path": ["/s?"], "slug": "home", "params": { "route": "Search" } },
      { "path": ["/nossas-lojas"], "forceWeb": true }
    ]
  }
}
```

#### deeplinkResolver

`slug` do Eitri-App que resolve os deeplinks: o alias `deeplink-resolver` apontando para `eitri-shopping-addons-deeplink-resolver-deco` (solicite à equipe Eitri), ou o slug direto.

`pageResolverUrl` (opcional): URL de um serviço que responde, por caminho, qual vitrine a página do site configura. Também abre o carrinho compartilhado do Sales App. Detalhes em [DEEPLINK.md](DEEPLINK.md).

#### sitePages

Com `"enabled": true`, toda URL do domínio da loja (e `category/` e `landingpage/` no prefixo) vai inteira para o Eitri-App da home, que abre a mesma página do site. Use apenas em apps que renderizam as páginas do site. Requer o addon 1.7.0 ou maior. Sem a entrada, o addon deduz a vitrine pelo caminho. O formato anterior, `"deeplinkResolver": { "sitePages": "app" }`, continua aceito.

#### deeplink.deeplinkMap

Regras por trecho de URL, avaliadas antes das regras padrão:

`path` = trechos procurados na URL
`slug` = Eitri-App a abrir, que recebe a URL em `deeplink` mais os `params`
`forceWeb` = `true` abre a própria URL no browser; uma URL abre essa URL

> ATENÇÃO: a alteração da configuração remota vale na hora. Valide o JSON antes de salvar e teste no ambiente de desenvolvimento antes de produção.

## App Links e Universal Links

Para a URL do site abrir o app, o domínio da loja precisa publicar:

- Android: `https://<dominio_da_loja>/.well-known/assetlinks.json`, com o pacote e a impressão SHA-256 do certificado de cada build que deve abrir o link.
- iOS: `https://<dominio_da_loja>/.well-known/apple-app-site-association`, com o app ID e os caminhos.

A Eitri fornece o conteúdo. Em lojas Deco os arquivos são servidos pelo próprio site.

## Ordem de resolução

URL do site (`https://...`):

1. Links de loja de aplicativos fecham o resolver.
2. Raiz do domínio abre a home.
3. Caminho terminado em `/p` abre o produto.
4. Regras do `deeplinkMap`.
5. Com `sitePages.enabled`: URL do domínio da loja vai inteira para a home do app.
6. Com `pageResolverUrl`: vitrine configurada na página do site, redirecionamentos e carrinho compartilhado.
7. Landing page do CMS da VTEX com aquele nome.
8. Sem nada acima: cada trecho do caminho vira um nível de categoria.
9. URL de outro domínio abre no browser (a partir da 1.7.0).

Prefixo (`prefixo://...`):

1. `home`, `cart`, `account`.
2. Regras do `deeplinkMap`.
3. `product/id`, `product/slug`.
4. Com `sitePages.enabled`: `category/` e `landingpage/` viram o caminho do site.
5. `collection`, `catalog`, `category`, `webview`, `search`, `landingpage`.
6. Com `sitePages.enabled`: caminho sem ação conhecida (`prefixo://lancamentos`) vira página do site.
7. Landing page do CMS da VTEX com aquele nome.

## Limitações conhecidas

- Até a versão 1.7.0 estar publicada no ambiente, URL do site com `filter.<chave>=` abre uma vitrine só com esses filtros, e as demais URLs do site perdem a query (ordenação e `orderFormId`). As UTMs são gravadas antes, então a atribuição continua certa.
- Não há deeplink para o detalhe de um pedido específico.
- O build de desenvolvimento do Android costuma ter outro pacote e outro certificado. Enquanto ele não estiver no `assetlinks.json` do site, links `https://` abrem o browser nesse build.
