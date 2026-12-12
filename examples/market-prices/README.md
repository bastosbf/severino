# Beer Prices (example app)

A price-comparison app for beer, anywhere it is sold (bar, market, restaurant,
or other), built the Severino way: spec first, free tier only (Flutter Web +
Firebase Spark + GitHub Actions).

- [SPEC.md](SPEC.md) - what we are building and the acceptance checklist
- [ARCHITECTURE.md](ARCHITECTURE.md) - data model, security model, free-tier budget

Status: MVP built in [app/](app/) from `templates/flutter-firebase` — not
deployed yet; it needs a Firebase project, the beer catalog seeded by an
admin (see [app/seed/README.md](app/seed/README.md)), and a first CI run to
verify compilation (see [app/SETUP.md](app/SETUP.md)).

Note: the folder is still called `market-prices` from the app's first
iteration; the app itself is Beer Prices.

The app UI is in Brazilian Portuguese (pt-BR) and the app is called
BeerMeUp; spec/architecture docs here stay in English. The standalone app
lives in its own private repo (`beermeup`); this copy mirrors it.
