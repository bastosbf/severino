# BeerMeUp

Compare o preço da cerveja nos bares, mercados e restaurantes perto de você, com histórico de preços registrado pela comunidade.

Você abre o app, ele encontra os lugares aprovados perto de você (bar,
mercado, restaurante), você escaneia o código de barras da cerveja e vê
quanto ela custa ali e nos lugares vizinhos — e pode registrar o preço da
prateleira para ajudar a comunidade. Vários registros por dia são bem-vindos;
o gráfico de histórico mostra um ponto por dia (a mediana dos registros
daquele dia).

Construído com Flutter Web + Firebase (Auth, Firestore e Hosting) no plano
gratuito Spark, a partir do template do Severino. Especificação e arquitetura
em [SPEC.md](SPEC.md) e [ARCHITECTURE.md](ARCHITECTURE.md) (em inglês);
critérios de aceite em [acceptance.json](acceptance.json).

## Como funciona

- **Lugares:** qualquer pessoa cadastra um lugar com o GPS atual; ele fica
  pendente até um admin aprovar.
- **Cervejas:** catálogo pré-cadastrado pelos admins (código de barras é a
  identidade). Usuário não cadastra cerveja.
- **Preços:** registros imutáveis com autor e horário; preço atual e gráfico
  usam a mediana diária por cerveja e lugar.

## Estrutura

- `lib/geo.dart` — geohash, limites de busca por raio, distância (Dart puro).
- `lib/stats.dart` — mediana diária em centavos, chaves de data, preço em R$.
- `lib/services.dart` — todo o acesso ao Firestore, consultas limitadas.
- `lib/screens/` — início (lugares próximos por GPS, raio, busca manual,
  cadastrar lugar), lugar (escanear código de barras ou digitar), cerveja
  (preços nos lugares, gráfico de mediana diária, registrar preço), admin
  (aprovar lugares e gerenciar o catálogo).
- `firestore.rules` — nega por padrão; cadastro de lugar pendente com
  categoria validada, aprovação e catálogo só de admin, preços imutáveis.
- `seed/` — catálogo inicial de cervejas (preencher os EANs reais) + loader.
- `test/` — testes unitários (geo/stats) e de regras de segurança (emulador).
- `.github/workflows/` — preview por PR e deploy ao mesclar na main,
  com analyze + testes como portão.

## Status

MVP pronto, projeto Firebase `beermeup-4b086` configurado (Auth
e-mail/senha e Firestore em `southamerica-east1`). Falta o primeiro deploy
pelo CI — que também é a primeira compilação de verdade —, o primeiro admin
e o catálogo de cervejas. Veja [SETUP.md](SETUP.md).
