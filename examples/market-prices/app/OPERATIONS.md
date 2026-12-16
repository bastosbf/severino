# Operação do BeerMeUp — guia do dono (dia 2)

Guia em linguagem simples para operar o app depois do lançamento.
Nenhum segredo fica neste arquivo.

- **App ao vivo:** https://beermeup-4b086.web.app
- **Código:** repositório privado `bastosbf/beermeup` (push na `main`
  dispara análise, testes, build e deploy de Hosting + regras/índices)
- **Firebase:** projeto `beermeup-4b086`, plano Spark (grátis, sem cartão;
  ao exceder a cota o serviço pausa, nunca cobra)
- **Escopo:** só Petrópolis. Catálogo de cervejas é pré-cadastrado por
  admin, com nome canônico `Nome Tipo volume ml` (ver `seed/README.md`
  e `seed/beer-aliases.json` — nunca criar duplicata variante).

## Contas (inventário, sem senhas)

| Conta | Para quê | Onde |
|---|---|---|
| Admin inicial do app | aprovar lugares, gerenciar catálogo | entregue ao dono na criação; trocar a senha no primeiro acesso |
| Conta Google do dono | Firebase Console + Google Analytics | console.firebase.google.com |
| GitHub do dono | repo + segredo de deploy `FIREBASE_SERVICE_ACCOUNT` | github.com → repo → Settings → Secrets |
| Conta de serviço de deploy | o CI publica Hosting e regras | chave só no secret do GitHub, nunca no chat/repo |

Segredo novo ou rotação: gerar no console e colar direto no destino
(secret do GitHub). Nunca pelo chat. Se uma chave passar pelo chat,
revogar e gerar outra direto no destino.

## Esqueci a senha / fiquei trancado fora

Na tela de entrar, **"Esqueci minha senha"** envia o link de redefinição
para o e-mail da conta (vale também para o admin único). Se o e-mail da
conta não existir mais, o dono do projeto Firebase cria outra conta no
app e promove a admin pelo console (abaixo) — ninguém fica trancado
para sempre enquanto tiver o Firebase Console.

## Admins: adicionar, remover, transferir

Admin é quem tem documento em `admins/{uid}` no Firestore.

- **Adicionar:** a pessoa cria conta no app; um admin (ou o dono no
  Firebase Console → Firestore → `admins`) cria o documento com id = UID
  dela (UID aparece em Authentication).
- **Remover:** outro admin apaga o documento dela. Pelas regras, um
  admin **não consegue apagar a si mesmo** (trava do último admin) —
  assim o app nunca fica sem admin por um toque errado. Saída do dono:
  promova o sucessor primeiro, confira que ele entra e vê a área de
  admin, só então remova o antigo.
- **Sem contas compartilhadas:** cada pessoa com seu login.

## Métricas: está funcionando?

- **Métrica de sucesso:** preços registrados por semana (`price_registered`)
  — é o que mantém a comparação útil. Apoio: `place_beers_opened` e
  `beer_comparison_opened` (valor entregue), `place_submitted`,
  `barcode_not_in_catalog` (demanda de catálogo). Sem dado pessoal nos
  eventos.
- **Onde ver:** Firebase Console → Analytics (dashboard e Realtime).
  A coleta começou na ativação do Analytics; não há dado retroativo.
  Se o dashboard pedir permissão da propriedade GA4, resolver na conta
  Google dona do projeto.

## Custos e paredes do grátis

Spark: Firestore ~50 mil leituras/dia, 20 mil escritas/dia, 1 GiB;
Hosting 10 GB/mês de transferência; Auth e-mail/senha grátis.
A coleta diária de folhetos e as consultas limitadas do app foram
desenhadas para caber nisso. Conferir uso em Firebase Console →
Usage and billing. Sem Cloud Functions/Storage (seria Blaze/pago).
Se um dia encostar na parede: primeiro limitar consultas/coleta;
só considerar pago com decisão explícita do dono.

## Alertas

- **Deploy quebrou:** GitHub → repo → Actions (falha na `main` = app
  antigo continua no ar; corrigir e push de novo). Ativar notificações
  do GitHub para falhas de workflow.
- **Cota/uso:** Firebase Console → Usage and billing; configurar alertas
  de uso do projeto quando disponíveis na conta.
- Não há alerta automático de "app fora do ar" hoje — gap conhecido.

## Exportar e restaurar os dados

- **Exportar:** os arquivos em `seed/` (catálogo, aliases e preços por
  data, incluindo backups `backup-*.json`) são a cópia versionada dos
  dados semeados. Para uma cópia completa e atual, exportar as coleções
  (`beers`, `places`, `prices`, `dailyPrices`, `latestPrices`, `admins`)
  pelo Firebase Console / ferramenta de exportação do Firestore e
  guardar o JSON fora do repo público. Conferir que o arquivo abre e
  tem as coleções antes de considerar o backup feito.
- **Restaurar:** catálogo via `seed/seed_beers.mjs` (dry-run primeiro,
  ver `seed/README.md`); demais coleções reimportando o JSON exportado
  com conta de serviço local do dono — nunca colar a chave no chat.
  Restaurar por cima de dado real só com backup do estado atual antes.
- Preços são imutáveis no app; correção é registro novo (a mediana
  diária absorve erro). Admin pode apagar registro abusivo/teste.

## Auditoria

Hoje não há trilha de auditoria de ações sensíveis (aprovação de lugar
guarda `approvedBy`; preço guarda autor e horário). Mudanças de admin
e exclusões pelo console não ficam registradas no app — gap conhecido,
aceitável nesta escala; revisar se entrar mais gente operando.

## Desligar com segurança (se um dia precisar)

1. Exportar os dados (acima) e guardar.
2. Avisar os usuários e tirar o app do ar (Firebase Console → Hosting
   → desativar o site) ou publicar página de encerramento.
3. Revogar a conta de serviço de deploy e apagar o secret no GitHub.
4. Apagar usuários do Authentication e, por fim, o projeto Firebase.
5. Anotar o que foi apagado e quando (retenção: preços/lugares são
   públicos; e-mails de conta são o dado pessoal a eliminar).
