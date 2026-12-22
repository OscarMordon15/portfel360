# Portfel 360 — GitHub Pages

Statyczna aplikacja do analizy raportów Trade Republic oraz XTB. Nie wymaga instalacji, bazy danych, kluczy API ani kompilacji.

## Uruchomienie na GitHub
1. Rozpakuj ZIP. Nie przesyłaj samego ZIP-u.
2. Otwórz swoje repozytorium i wybierz **Add file → Upload files**.
3. Prześlij pliki `index.html`, `style.css`, `app.js`, `engine.mjs`, `README.md` oraz `.nojekyll` (jeśli jest widoczny). Wszystkie powinny znajdować się w głównym katalogu repozytorium, nie w dodatkowym podfolderze. Plik .nojekyll jest opcjonalny.
4. Kliknij **Commit changes**.
5. Otwórz **Settings → Pages**.
6. W **Build and deployment** ustaw **Source: Deploy from a branch**, gałąź **main** (lub inną, na którą przesłano pliki) i folder **/(root)**. Kliknij **Save**.
7. Poczekaj na publikację. W sekcji Pages pojawi się adres Twojej witryny.

Oficjalna instrukcja: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Użycie i prywatność
- Trade Republic: wgraj CSV z historią transakcji.
- XTB: wgraj raporty XLSX lub ZIP z raportami z kilku rachunków.
- Kod przetwarza raporty w przeglądarce; nie wysyła ich do serwera.
- GitHub Pages może być publicznie dostępne. ZIP nie zawiera prywatnych raportów ani danych rachunków. Nie przesyłaj raportów do repozytorium — wybieraj je wyłącznie w działającej aplikacji.
- Opcja pamiętania danych korzysta z lokalnej pamięci przeglądarki. Na współdzielonym urządzeniu pozostaw ją wyłączoną; także inne strony w tej samej domenie mogą mieć dostęp do tej pamięci.
- Wycena nie pobiera automatycznie aktualnych notowań. Aktualizuj ceny i kursy walut, jeśli raport ich nie dostarcza. Zweryfikuj saldo gotówkowe, zwłaszcza w przypadku niepełnej historii.

## Uruchomienie lokalne (opcjonalne)
Z katalogu z rozpakowanymi plikami uruchom:
```sh
python3 -m http.server 8000
```
Otwórz http://localhost:8000 w przeglądarce. Nie uruchamiaj przez dwuklik pliku HTML — przeglądarka może zablokować moduły JavaScript.

## Pliki
- index.html — interfejs
- style.css — wygląd
- app.js — logika interakcji
- engine.mjs — import, analiza i obliczenia
