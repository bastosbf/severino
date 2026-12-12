# Configuração — BeerMeUp do MVP ao app no ar (grátis)

Passos humanos marcados com 👤. Nunca cole senhas ou chaves de conta de
serviço no chat.

## 1. 👤 Contas e projetos
- Conta no GitHub + repositório **privado** `beermeup` para o app.
- Projeto Firebase no plano **Spark** (grátis, sem cartão):
  https://console.firebase.google.com
  - Ativar **Authentication → E-mail/senha**.
  - Criar o **Cloud Firestore** (as regras deste repo negam por padrão).
  - Ativar o **Hosting**.

## 2. 👤 Segredo de deploy (vai direto para o GitHub, nunca pelo chat)
Firebase Console → Configurações do projeto → Contas de serviço → Gerar nova
chave privada. Depois, no GitHub: repo `beermeup` → Settings → Secrets and
variables → Actions → New repository secret → nome `FIREBASE_SERVICE_ACCOUNT`,
valor = o JSON baixado inteiro.

## 3. Deploy
Push na `main` dispara o CI: analyze, testes, build web e deploy de Hosting
+ regras/índices do Firestore. O app fica em
`https://beermeup-4b086.web.app`. Câmera e GPS precisam de HTTPS, que o
Hosting fornece.

## 4. 👤 Primeiro admin
Admin é quem tem documento na coleção `admins`, e só admin adiciona admin —
o primeiro é criado à mão:
1. Abra o app, crie sua conta e copie seu UID em Firebase Console →
   Authentication.
2. Firebase Console → Firestore → coleção `admins`, documento com id = seu
   UID, qualquer campo (ex.: `since: "2026-12-12"`).
3. Recarregue o app: o ícone de admin aparece na barra superior.

## 5. 👤 Catálogo de cervejas
Cervejas são pré-cadastradas só por admins. Preencha os códigos de barras
(EAN) reais em `seed/beers.json` (veja [seed/README.md](seed/README.md)) e
carregue pela tela de admin, pelo script ou pelo console. Confira escaneando
uma cerveja cadastrada: ela deve abrir a página da cerveja.

## 6. Desenvolvimento local com emuladores
```bash
firebase emulators:start          # Auth + Firestore + Hosting locais
npm install && npm run test:rules # testes das regras de segurança
flutter test                      # testes unitários geo/stats
flutter run -d chrome
```

## Limites do plano gratuito
- As cotas do Spark param o serviço ao exceder — nunca geram cobrança.
  Confira os limites atuais em https://firebase.google.com/pricing.
- Sem Cloud Functions / Cloud Storage / login por telefone no Spark
  (são do Blaze): sem fotos na v1 e a mediana diária é calculada no cliente
  (troca documentada em ARCHITECTURE.md).
- Leituras do Firestore são cobradas por documento: toda consulta aqui é
  limitada com `limit()` e o gráfico lê medianas diárias, não preços brutos.
