# VARIVO – tjedni menu

Web aplikacija za slaganje tjednog menija iz baze jela. Nazivi i cijene se ne upisuju ručno pa se ne mogu pogriješiti. Uključen je ispis (tjedni A4 položeno, dnevni A4 uspravno) i izvoz PNG-a za Facebook/Instagram.

- **Frontend:** statički HTML/JS (bez builda), hostan na GitHub Pages
- **Backend:** Supabase (Postgres + prijava + Row Level Security)

## Uloge

| Uloga | Smije |
|---|---|
| **admin** | sve: baza jela i cijene, postavke, korisnici, otključavanje objavljenog tjedna |
| **kuhar** | slaže tjedni meni odabirom iz baze, objavljuje (zaključava) ga, ispis i export. **Ne može** mijenjati nazive ni cijene. |
| **čeka** | registriran, ali bez pristupa dok mu admin ne dodijeli ulogu |

Prvi korisnik koji se registrira automatski postaje **admin**.

## Kako radi tjedan

1. Odabereš tjedan strelicama (od četvrtka aplikacija sama nudi idući tjedan).
2. Po danu upišeš dio naziva („pilec”, „grah”…) i Enterom ili klikom dodaš jelo. Bez upita se prvo nude najčešće korištena jela.
3. **Kopiraj prethodni tjedan** prenese cijeli prošli tjedan, a neaktivna jela preskoči.
4. **Objavi i zaključaj** zamrzne nazive i cijene za taj tjedan. Kasnija promjena cijene u bazi ne mijenja objavljeni ni arhivirani meni. Otključati može samo admin.
5. Jelo koje je bilo na meniju ne može se obrisati, samo deaktivirati.

## Postavljanje (jednom, oko 10 minuta)

### 1. Supabase
1. Napravi projekt na <https://supabase.com> (regija **Frankfurt / eu-central-1**).
2. **SQL Editor → New query →** zalijepi cijeli `supabase/schema.sql` **→ Run**. Time se kreiraju tablice, pravila pristupa i početna baza od 13 jela.
3. **Authentication → URL Configuration:**
   - *Site URL:* `https://vidovicante.github.io/varivo-menu/` (ili tvoja domena)
   - *Redirect URLs:* dodaj istu adresu
4. **Project Settings → API:** kopiraj *Project URL* i *anon / publishable key* u `config.js`.
   Nikad ne stavljaj `service_role` / secret ključ u kod.

### 2. GitHub Pages
- Repo → **Settings → Pages → Source: GitHub Actions**. Workflow `.github/workflows/pages.yml` objavljuje stranicu na svaki push u `main`.
- Pages za **privatni** repo traži GitHub Pro/Team. Ako ga nemaš, imaš dvije opcije:
  - repo prebaci u **public**. Kod ne sadrži tajne jer `anon` ključ je javan po dizajnu, a podatke štite RLS pravila u bazi.
  - ili spoji repo na Cloudflare Pages / Netlify (besplatno, radi s privatnim repoom, bez build koraka).

### 2b. Totohost (meni.varivo.hr)
Workflow `.github/workflows/totohost.yml` na svaki push u `main` šalje datoteke na Totohost preko FTPS-a.
GitHub → Settings → Secrets and variables → Actions → *New repository secret*:

| Secret | Vrijednost |
|---|---|
| `FTP_SERVER` | FTP poslužitelj iz cPanela (FTP Accounts → Configure FTP Client → *FTP Server*) |
| `FTP_USERNAME` | puno korisničko ime FTP računa, npr. `deploy@varivo.hr` |
| `FTP_PASSWORD` | lozinka tog FTP računa |

FTP račun mora imati direktorij poddomene kao početni (npr. `/home/…/meni.varivo.hr`), jer workflow piše u njegov korijen.

### 3. Prvi korisnici
1. Otvori stranicu → **Registracija** → potvrdi e-mail → ti si admin.
2. Kuhar se registrira na istoj stranici, a ti mu u **Korisnici** postaviš ulogu `kuhar`.
3. Ako želiš zatvoriti registraciju za strance: Supabase → Authentication → Sign In / Providers → isključi *Allow new users to sign up*. Korisnike tada dodaješ sam preko *Authentication → Users → Invite user* i dodijeliš im ulogu u aplikaciji.

## Datoteke

```
index.html          sučelje + stilovi
app.js              logika (prijava, tjedan, jela, postavke, korisnici, ispis/export)
render.js           iscrtavanje menija (canvas) – print A4 i PNG za mreže
assets.js           originalni VARIVO logo (znak + natpis)
config.js           Supabase URL + anon ključ
supabase/schema.sql baza, RLS pravila, funkcije za objavu, početna jela
```

## Lokalni pregled

```
python3 -m http.server 8000
# → http://localhost:8000
```
Za prijavu s lokalne adrese dodaj `http://localhost:8000/` u Supabase *Redirect URLs*.
