# Museokartta

Puhelimen kotinäytölle lisättävä kartta museoista, joihin pääsee Museokortilla. 365 museota, haku nimellä ja kaupungilla, rajaukset, luettelo lähimmästä alkaen sekä omat merkinnät "Haluan käydä" ja "Käyty".

Yksityinen harrastesovellus, ei Museokortin tai museot.fi:n palvelu.

## Lisääminen puhelimeen

- iPhone: avaa osoite Safarissa, paina Jaa ja valitse Lisää Koti-valikkoon.
- Android: avaa osoite Chromessa, avaa valikko ja valitse Lisää aloitusnäytölle.

Omat merkinnät tallentuvat vain laitteeseen. Omat-välilehdeltä saa varmuuskopion.

## Tietojen alkuperä

| Tieto | Lähde |
| --- | --- |
| Museoluettelo, osoitteet, aukioloajat ja niiden huomautukset | museot.fi, aukioloajat päivittyvät viikoittain |
| Kuvaukset | Claude kirjoitti museoiden esittelyjen ja yleistiedon pohjalta. Niissä voi olla virheitä. |
| Kuvat | Wikimedia Commons, haetaan museota avattaessa. Tekijä ja lisenssi näkyvät kuvan alla. |
| Sijainnit | Digi- ja väestötietoviraston osoitteet (CC BY 4.0) Overture Mapsin kautta, Overture Maps, Wikidata (CC0). Muutama sijainti on asetettu käsin. |
| Kartta | © OpenStreetMapin tekijät (ODbL) |

Sovellus varoittaa juhlapyhistä ja päättyneistä aukiolokausista museon huomautuksen perusteella, mutta aukiolo kannattaa aina tarkistaa museosta.

## Viikoittainen päivitys

`.github/workflows/julkaise.yml` hakee aukioloajat, poikkeukset ja sulkemistiedot museot.fi:stä maanantaiaamuisin ja julkaisee sivun. Päivityksen voi käynnistää myös itse: Actions, Päivitä ja julkaise, Run workflow.

- Jos sivuja ei voida lukea tai tietoja puuttuu paljon, vanhat ajat jäävät voimaan ja repoon tulee issue.
- Uudet ja poistuneet museot sekä muuttuneet osoitteet kerrotaan issuessa. Uudelle museolle pitää lisätä kuvaus ja sijainti käsin.
- Pages-asetuksissa lähteen pitää olla GitHub Actions.

## Kehittäminen

Ei koontivaihetta eikä riippuvuuksia. Leaflet ja leaflet.markercluster ovat kansiossa `vendor`.

    npm test        # testit
    npm run paivita # hakee aukioloajat
    npm run stamp   # aja aina ennen julkaisua, jotta puhelimet hakevat uuden version

`tools/aineisto` sisältää skriptit, joilla `museot.json` koottiin. Ne ovat tallessa mallina: `build.py` tarvitsee myös välitiedostoja, joita tässä kansiossa ei ole.
