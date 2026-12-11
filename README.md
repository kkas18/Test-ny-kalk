# Cifra – presis kalkulator-app

Cifra er en moderne kalkulator du installerer på telefonen som en vanlig app
(PWA, Progressive Web App). Den er laget med tanke på Samsung Galaxy (S24 og lignende),
fungerer helt uten nett etter første åpning, og trenger ingen app-butikk.

## Funksjoner

- Standard tastatur med Samsung-lik prosent (200 + 10 % = 220)
- Vitenskapelig panel: sin/cos/tan (DEG/RAD), inverse funksjoner, potenser, røtter,
  ln, log, fakultet, parenteser, π, e og 1/x – vises automatisk i liggende modus
- Svar vises mens du skriver, gjentatt «=» (5 + 3 = = = gir 8, 11, 14), og
  parenteser lukkes automatisk
- Historikk: trykk på et resultat for å sette det inn, trykk på et uttrykk for å
  redigere det, sveip til venstre for å slette, «Tøm alt» med angre
- Minnetaster (MC, MR, M+, M−)
- Trykk på resultatet for å kopiere, sveip til venstre i displayet for å slette ett tegn,
  hold inne slett-tasten for å slette fortløpende
- Norsk eller engelsk etter telefonens språk, med desimalkomma på norsk
- Mørkt, lyst og automatisk tema, tastelyd (kan slås av) og vibrasjon
- Android-tilbakeknappen lukker historikken i stedet for å avslutte appen
- Fysisk tastatur støttes (nyttig med Samsung DeX)
- Snarveier fra app-ikonet: hold inne ikonet for «Vitenskapelig» og «Historikk»

## Publisere med GitHub Pages (én gang)

1. Gå til repoet på GitHub → **Settings** → **Pages**.
2. Under **Build and deployment → Source** velger du **GitHub Actions**.
3. Slå sammen endringene til `main` (eller kjør workflowen manuelt under **Actions**).
   Workflowen kjører testene og publiserer appen.
4. Appen ligger da på `https://<brukernavn>.github.io/<repo-navn>/`
   (for dette repoet: `https://kkas18.github.io/Test-ny-kalk/`).

## Installere på telefonen (Galaxy S24)

**Chrome:** Åpne adressen over → meny (⋮) → **Installer app** / **Legg til på startsiden**.
En installer-knapp vises også øverst i appen når nettleseren tilbyr det.

**Samsung Internet:** Åpne adressen → meny (☰) → **Legg til side på** → **Startskjerm**.

Appen får eget ikon i appskuffen, åpnes i fullskjerm og fungerer uten nett.

## Oppdatere appen

Push til `main`. Workflowen gir hver publisering en unik versjon, så installerte
apper viser automatisk «Ny versjon klar – Oppdater».

Publiserer du på en annen måte (uten workflowen), endre `VERSION` i `sw.js` for hver
utgivelse – ellers fortsetter telefonene å bruke den gamle versjonen.

## Utvikling

Ingen avhengigheter – kun Node 18 eller nyere.

```bash
npm test
```

```bash
npm run serve
```

`npm run serve` starter en lokal server på http://localhost:8080.
`npm run icons` lager PNG-ikonene på nytt fra designet i `tools/generate-icons.mjs`.

## Struktur

    index.html                  Appskall
    css/app.css                 Design, layout og animasjoner
    js/engine.js                Regnemotor (parser, evaluering, tallformatering) – uten DOM
    js/app.js                   Brukergrensesnitt, språk, historikk, PWA-logikk
    manifest.webmanifest        PWA-manifest (navn, ikoner, snarveier)
    sw.js                       Service worker (offline-cache, oppdateringer)
    icons/                      Vektor- og PNG-ikoner (vanlig, maskable, monokrom, Apple)
    fonts/                      Selvhostede skrifter (Inter, Space Grotesk – SIL OFL 1.1)
    tests/engine.test.js        Automatiske tester for regnemotoren
    tools/generate-icons.mjs    Ikongenerator uten avhengigheter
    tools/serve.mjs             Lokal testserver
    .github/workflows/deploy.yml  Test + publisering til GitHub Pages

## Personvern

Appen gjør ingen kall til tredjeparter. Skrifter ligger i appen, og historikk og
innstillinger lagres kun lokalt på telefonen.
