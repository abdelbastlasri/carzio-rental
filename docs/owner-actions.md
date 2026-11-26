# Carzio — owner actions runbook

Last checked: 2026-11-26

Everything below is outside the repository: DNS zones, Google Search Console and
the Google Business Profile. The code side is already in place; this file lists
the exact remaining steps and the evidence we have for each one.

---

## 1. E-mail deliverability — DNS records still missing

**Status of the sending setup (production, `/api/status`):**

| Check | Value |
|---|---|
| SMTP host | `smtp.gmail.com:587` (Google) |
| SMTP user | `c***@carzio.ma` |
| SMTP verified | **yes** (`smtpVerified: true`, `smtpError: null`) |
| Effective primary | **Gmail** (`emailPrimary: "gmail"`), Resend as automatic fallback |
| Live test | `POST https://www.carzio.ma/api/contacts` → **HTTP 201**, `notification: "sent"` (row `CT-1794308448944-xj48`) |

**What is already in DNS for `carzio.ma`:**

| Record | Type | Value | Status |
|---|---|---|---|
| `carzio.ma` | MX | `SMTP.GOOGLE.COM` | ✅ present |
| `google._domainkey.carzio.ma` | TXT | `v=DKIM1; k=rsa; p=…` | ✅ present (Gmail DKIM) |
| `carzio.ma` | TXT | `google-site-verification=…` | ✅ present (Search Console) |
| `carzio.ma` | TXT | **SPF missing** | ❌ to add |
| `_dmarc.carzio.ma` | TXT | **DMARC missing** | ❌ to add |
| Resend sending subdomain | TXT + MX + DKIM | **not configured** | ❌ only needed for the fallback provider |

The code side is already adjusted: notification mail no longer sends
`Precedence: bulk` or `List-Unsubscribe` headers, and it includes a `Reply-To`
pointing to Carzio on both providers. Production currently has
`EMAIL_PROVIDER=gmail`, so Gmail is primary and Resend is the automatic fallback;
without that setting Resend is attempted first and Gmail is the fallback.

**Records to add**

1. **SPF** — TXT on the apex `carzio.ma` (single record, do not add a second SPF record):

   | Host | Type | Value | TTL |
   |---|---|---|---|
   | `@` (`carzio.ma`) | TXT | `v=spf1 include:_spf.google.com ~all` | Auto / 3600 |

   Do **not** add `include:resend.com`: `resend.com` does not publish an SPF
   policy, so that include would make SPF fail. Resend authenticates its own
   sending subdomain, which is configured in step 3.

2. **DMARC** — TXT on `_dmarc.carzio.ma`. Start in monitoring mode, then tighten
   once the reports look clean:

   | Host | Type | Value | TTL |
   |---|---|---|---|
   | `_dmarc` (`_dmarc.carzio.ma`) | TXT | `v=DMARC1; p=none; rua=mailto:contact@carzio.ma; fo=1` | Auto / 3600 |

   After a few weeks of clean reports, move to `p=quarantine` and then `p=reject`.

3. **Resend fallback** (only if you want Resend to keep working) — open
   Resend → Domains → `carzio.ma` and add the records exactly as shown there.
   Resend uses a sending subdomain, so the set normally includes:

   | Host | Type | Value |
   |---|---|---|
   | `send.carzio.ma` | TXT | `v=spf1 include:amazonses.com ~all` |
   | `send.carzio.ma` | MX | the regional `feedback-smtp.<region>.amazonses.com` host shown by Resend, priority 10 |
   | `resend._domainkey.carzio.ma` | TXT | the unique `p=…` DKIM value shown by Resend |

   The DKIM value is unique to the domain; copy it from the dashboard rather
   than from this document. Resend must show the domain as **Verified** before
   the fallback can send.

Until at least SPF exists, the Gmail sender still works (Google signs with its
own domain), but SPF alignment for `carzio.ma` is missing, which hurts
deliverability to other providers.

---

## 2. Google Search Console

**Evidence already gathered (no action needed to prepare):**

- `https://www.carzio.ma/robots.txt` → 200, `Allow: /` + `Sitemap: https://www.carzio.ma/sitemap.xml`
- `https://www.carzio.ma/sitemap.xml` → 200, valid XML, **117 URLs**, hreflang
  alternates for `en / fr / de / es / pl` + `x-default`
- **All 117 sitemap URLs return HTTP 200** (checked 2026-11-10)
- The `google-site-verification` TXT record is already published

**Remaining steps (need your Google account):**

1. Open <https://search.google.com/search-console> and add the
   *Domain property* `carzio.ma` (the TXT record is already there, so it will
   verify immediately).
2. Sitemaps → submit `https://www.carzio.ma/sitemap.xml`.
3. URL Inspection → test `https://www.carzio.ma/` and `https://www.carzio.ma/en/privacy`.
4. Check **Settings → Hreflang**: the `x-default` tag points to the English
   version of each page (fixed in the code on 2026-11-10).

---

## 3. Google Business Profile — “from 5 days”

The website itself never said “from 7 days” (verified by a full-text search of
the source and of the five locale files) — it says:

> Full Insurance from 5 days — a surcharge of 10 € per day when the vehicle is in
> the higher band, available only from 5 billed days.

So only the **Business Profile** listing needs updating. Suggested replacement
description (paste it into the profile “Business description” field):

```
Car rental at Agadir Al Massira Airport (Carzio). Free delivery at the
airport and at our Agadir agency. 0 MAD deposit, no card hold, payment at key
handover. Full Insurance from 5 days. Minimum rental 72 hours, billed in
24-hour blocks. Free second driver, free baby seat and booster. Unlimited
kilometres. Delivery to Marrakech and Casablanca: 80 € per trip; Taghazout,
Tamraght and Essaouira on request. Open 24/7 at Agadir Al Massira airport.
```

---

## 4. Content admin (Cars / News / Blog)

The admin code is in place. The steps below connect it to Supabase and Vercel.
Admin writes use the **server-only** `SUPABASE_SERVICE_ROLE_KEY`; the browser
never receives that key.

### 4.1 Run the SQL migrations

1. Open Supabase → **SQL Editor** → **New query**.
2. Paste and run `server/add-attribution-columns.sql` (booking attribution
   columns and indexes).
3. Paste and run `server/add-content-tables.sql` (creates `cars` and
   `content_posts`).
4. Open **Table Editor** and confirm both tables exist. Row Level Security is
   enabled on both and there are **no public policies**: only the service role
   can read or write them. This is intentional.

Both scripts are safe to re-run.

### 4.2 Add the Vercel environment variables

Project → **Settings** → **Environment Variables** (Production, and Preview if
you want to test there):

| Name | Required | Notes |
|---|---|---|
| `SUPABASE_URL` | yes | Same project URL already used by bookings. |
| `SUPABASE_ANON_KEY` | yes | Public key; reads live car prices. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | **Secret.** Server API and build only. Never prefix it with `VITE_`. |
| `ADMIN_PASSWORD` | yes | Existing admin login password. |
| `VERCEL_DEPLOY_HOOK_URL` | yes | Build hook for the production branch (see below). |
| `SUPABASE_CONTENT_BUCKET` | optional | Defaults to `carzio-media`. |

Create the deploy hook in Vercel → **Settings** → **Git** → **Deploy Hooks**.
Use the production branch and a name such as `content-publish`, then copy the
URL into `VERCEL_DEPLOY_HOOK_URL`. Saving content calls that URL, and Vercel
rebuilds the site in about 1–2 minutes.

The build command must stay `npm run build`. It runs
`scripts/sync-content.mjs` first, then TypeScript, Vite and prerendering, so new
and edited pages stay in the static HTML and sitemap.

### 4.3 Verify the connection

```powershell
curl.exe -s https://www.carzio.ma/api/status
```

Expected flags:

- `contentAdminConfigured: true` (service-role key present)
- `deployHookConfigured: true` (deploy hook present)
- `contentBucket: "carzio-media"`
- `adminConfigured: true`

Then log in to the admin and open **Cars**, **News** and **Blog**. A successful
save says the public site will refresh in about 1–2 minutes. If it says
“Content admin is not configured”, the service-role variable is missing or the
deployment has not been redeployed since it was added.

The storage bucket is created automatically on the first upload and repaired to
public if it already exists as private. Uploads are resized to at most 1600 px,
converted to WebP and capped at 3 MB.

### 4.4 What the owner can now do

- **Cars:** add, edit, hide, delete/restore, reorder, set the homepage featured
  cars, upload/replace photos, change price, seats, doors, bags, transmission,
  A/C, GPS, touchscreen, unlimited km, insurance band and extras.
- **News / Blog:** create, edit, delete/restore, publish or save drafts in all
  six languages, choose an approved photo or upload an owner photo, edit the
  Markdown body, and copy an article to another language as an unpublished
  draft (nothing is machine-translated).
- Deleting is a soft delete: items move to **Trash** and can be restored.
  “Use original version” discards admin changes to a repository article.

---

## 5. Re-run the live checks after the DNS and content setup

```powershell
# SPF
nslookup -type=TXT carzio.ma
# DMARC
nslookup -type=TXT _dmarc.carzio.ma
# Resend sending subdomain (if used)
nslookup -type=TXT send.carzio.ma
nslookup -type=TXT resend._domainkey.carzio.ma
# Bookings/email/content configuration
curl.exe -s https://www.carzio.ma/api/status
# Contact form end-to-end (one message, then check the inbox)
curl.exe -s -X POST https://www.carzio.ma/api/contacts `
  -H "Content-Type: application/json" `
  --data-binary "@contact-test.json"
```

Expected response for the contact form: `"notification":"sent"`.
