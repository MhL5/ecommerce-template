# Launch accounts checklist: eNamad, Zarinpal, Kavenegar

This is the store owner's checklist for GitHub issue MhL5/ecommerce-template#20. Follow it top to bottom. It is "done" when the developer has the values in [Handover to the developer](#7-handover-to-the-developer).

Researched on 2026-12-09. Rules, prices and timelines in Iran change often, so treat every number as approximate and re-check it on the provider's site before you pay.

**How sources are marked**

- **[P]**: confirmed on the provider's own site (zarinpal.com, kavenegar.com).
- **[S]**: secondary source only (blogs, news, hosting companies, plugin docs). Zarinpal's own blog posts about eNamad are counted as [S] for eNamad rules.
- **UNVERIFIED**: no reliable source found. Ask the provider.

enamad.ir, shaparak.ir, cra.ir and the Kavenegar/Zarinpal user panels could not be reached from outside Iran. So **no eNamad rule below is confirmed from enamad.ir itself.** Open those pages from inside Iran and re-check every item marked UNVERIFIED.

---

## 1. The short version

1. **One person owns everything.** The mobile SIM, domain registrant, bank account (Sheba), eNamad and Zarinpal account must all be in the same person's (or company's) name. A Shaparak rule disables gateways whose owner does not match the eNamad holder [S].
2. **The order is fixed:**
   - business licence (if needed)
   - live website
   - eNamad
   - Zarinpal gateway

   Kavenegar can run in parallel at any time.
3. **eNamad is required for any live internet payment gateway**, including Zarinpal. Zarinpal says so directly in its 1405 guides [P]. There is no workaround: Zarinlink is suspended and also needs an active gateway [P].
4. **The website must be live before applying for eNamad.** That means real products, prices, a working cart and checkout, Contact, Terms, About and the right contact details. This is why issue #19 (legal pages) and a working checkout block this issue.
5. **Rough total time: 2–5 weeks.** Most of it goes to the business licence (if needed) and eNamad. Zarinpal itself takes about 1–2 working days.

---

## 2. Before you start: decisions and documents

### Decide

- [ ] **Individual (حقیقی) or company (حقوقی)?**
  - An individual aged 18+ can get eNamad and Zarinpal in their own name [S].
  - A company applies through its CEO and needs company documents.
- [ ] **The domain name.** It must be registered **in the owner's name**.
  - `.ir` domains are registered at nic.ir, and the nic.ir registrant record is what eNamad checks [S].
  - `.com` is allowed: zarinpal.com itself carries an eNamad seal (observed).
  - Changing the domain later means redoing eNamad and the Zarinpal gateway, so choose carefully.
- [ ] **The product categories you will sell.** Some categories need extra permits before eNamad [S]:
  - food and supplements
  - cosmetics and hygiene products
  - medicine and medical equipment
  - gold and jewellery
  - travel
  - education

### Prepare (individual)

- [ ] National ID card (کارت ملی), and birth certificate details.
- [ ] A **mobile SIM registered in the owner's own name**. eNamad, Zarinpal and Kavenegar all check mobile against national code (a Shahkar-style match).
- [ ] Military service status (men). eNamad checks it automatically [S].
- [ ] A **landline** at the business address. eNamad verifies it with an automated call [S].
- [ ] A **business address with a 10-digit postal code** where you can physically receive a letter from Iran Post (see eNamad step 6).
- [ ] An **email address** you check, ideally on the store's domain.
- [ ] A **bank account in the owner's name** and its **Sheba (IBAN)** number, used for Zarinpal settlement [P for Sheba; "own name" is near-certain, S].
- [ ] A printer, plus a phone camera for a selfie holding a signed form (Zarinpal silver level) [P].
- [ ] **Tax tracking code (کد رهگیری مالیاتی).** The Zarinpal gateway request form asks for it [P].
  - Where it comes from is UNVERIFIED. One source says eNamad shows it after payment. It is normally obtained by registering the online business at the national tax portal (my.tax.gov.ir).
  - Ask Zarinpal support (021-45628000) which applies.

### Prepare (company only)

- [ ] Official gazette notice of registration (روزنامه رسمی), articles of association (اساسنامه), and the latest changes notice.
- [ ] CEO's national ID and mobile in the CEO's name.
- [ ] A bank account and Sheba in the **company's** name.
- [ ] The company national ID (شناسه ملی).

### Business licence: open question, check first

- [ ] Check whether you need a **virtual business licence (پروانه کسب مجازی)** from the National License Portal (mojavez.ir). Sources disagree [S]:
  - Newer sources say a licence for the category "فروش انواع کالا در فضای مجازی" is now required for the standard (starred) eNamad.
  - They also say a physical shop licence (جواز کسب) alone is not accepted, and that home-business licence holders are exempt.
  - Zoomit (2026-12-08) reports that eNamad **renewals** now require a licence from mojavez.ir, which takes about **10+ days**.
  - The no-star eNamad (below) may not need one.
  - **Do this first**, from inside Iran on enamad.ir and mojavez.ir, because it can add two weeks.

---

## 3. Step 1: Get the website ready for review (blocks on #19)

eNamad reviewers look at the live site, and Zarinpal checks it again. Before applying, the production site must have all of the following [S unless marked].

**Hosting and domain**

- [ ] The site is live on the final domain over **HTTPS**, with a valid certificate and no broken redirects.
  - SSL is formally needed only for two-star eNamad, but reviewers expect it.

**Catalogue and checkout**

- [ ] **Real products.** At least one, and ideally the real catalogue. Each has a name, photo, exact price in Toman and a description. No empty catalogue, "coming soon" page or test or placeholder content.
  - Issue #19 removes the demo copy in `Hero.tsx`, `ValueProps.tsx` and `SiteFooter.tsx`.
- [ ] A **working cart, order summary and checkout.** Reviewers may place a test order.
  - What the payment step should do before the real gateway exists is UNVERIFIED. Ask eNamad or Zarinpal support whether sandbox or "payment coming soon" is acceptable at review time.
- [ ] **A test customer account for reviewers.** eNamad shows a test username and password in its portal and asks you to create that customer account on your site [S, from Zarinpal's guide].
  - Our sign-in is by mobile number and SMS code (issue #4), so we will probably need the **optional password** login to work for that account. Confirm the exact format from inside the eNamad portal.

**Required pages**

- [ ] **Contact page and footer.** Full postal address, postal code, landline, mobile and active email. These must **exactly match** what you enter in the eNamad portal.
- [ ] **Terms page, linked from the footer on every page.** It covers:
  - terms of use
  - returns and refunds
  - shipping cost and time
  - payment methods
  - privacy
- [ ] **About page.** Zarinpal reviewers expect "contact us" and "about us" [S]. No eNamad rule was found that requires About, but it costs nothing to have.

**Badge slot**

- [ ] A **footer slot for the eNamad badge**. Issue #19 adds it, and the badge code is pasted in after Step 2.

Issue #19's scope (About, Contact, Terms, Privacy, Returns, badge slot, demo copy removed) matches this list. In addition, the checkout, products and the reviewer test account must work in production.

---

## 4. Step 2: eNamad (نماد اعتماد الکترونیکی)

All steps below are [S]. They are consistent across several 2025–2026 guides, including Zarinpal's own blog. Confirm them on enamad.ir.

### Levels

| Level | What it needs | Limits | Time to issue |
|---|---|---|---|
| **No-star (بدون ستاره)** | Identity and domain check | About **100 transactions or 100M Toman per month**. Above that you must upgrade within 10 days or the gateway is disabled. | Hours |
| **One star** | Full identity, phone, postal address and site review | No volume cap | About 2–3 days after the address check, 1–10 days overall |
| **Two stars** | One star plus SSL | No volume cap | — |

Two to five stars come from a separate paid rating. You don't need them for launch.

**Recommendation:** start with one star if the licence question is resolved quickly. Otherwise take the no-star seal to launch, then upgrade before you pass about 100 orders a month.

### Steps

1. [ ] On **enamad.ir**, log in through the government single sign-on (دولت من) with the owner's mobile number and an SMS code. Enter national code and birth date, and identity details then auto-fill.
2. [ ] Choose **"ایجاد کسب‌وکار جدید"**. Enter the domain (without `https://`) and the business name in Persian and Latin.
3. [ ] **Verify domain ownership** using one of these. Ask the developer for help with the file or meta tag.
   - a code sent to the domain registrant's email
   - uploading a file to the server
   - a `<meta>` tag on the homepage
   - temporarily changing the page title
4. [ ] Choose the **activity category and sales type**, and upload any category permit or business licence that is requested.
5. [ ] **Contact details:**
   - verify the email by code
   - verify the landline by automated call
   - enter the postal code (the address auto-fills from Iran Post) and pin the location on the map
6. [ ] **Address verification:** eNamad generates a 6-digit code and Iran Post delivers it **physically** to the address, at a cost of about 17–20k Toman. Enter it in the portal when it arrives.
7. [ ] Create the **reviewer test customer account** on the site, as shown in the portal.
8. [ ] Accept the commitment letter (تعهدنامه) and pay the fee.
9. [ ] Wait for review, and fix anything the reviewers flag. Common rejection reasons are contact details that don't match, missing terms, and placeholder content.
10. [ ] When approved, copy the **badge HTML code** from the portal and send it to the developer. **Use the official linked code, never a screenshot or static image of the logo.** Showing the logo without the issued link is penalised.

### Cost and validity (approximate, [S])

- Standard seal: about **175,000 Toman for 2 years** (the 1403–1405 tariff). No-star: about 50k Toman in year 1, plus 125k in year 2.
- Address letter: about **17–20k Toman**.
- Zarinpal sells a done-for-you no-star eNamad service for about **600,000 Toman** [S, from a search snippet].
- Validity is **2 years** according to most recent sources; one Zarinpal post says 1 year.
- **Renew about 3 weeks before expiry.** An expired eNamad makes Shaparak close the payment gateway immediately [S, Zoomit 2026-12-08]. Put a calendar reminder in now.

### What the badge looks like (observed on live sites)

```html
<a referrerpolicy="origin" target="_blank" href="https://trustseal.enamad.ir/?id=NNNNNN&Code=XXXXXXXXXXXXXXXXXXXX"><img referrerpolicy="origin" src="https://trustseal.enamad.ir/logo.aspx?id=NNNNNN&Code=XXXXXXXXXXXXXXXXXXXX" alt="" style="cursor:pointer" id="XXXXXXXXXXXXXXXXXXXX"></a>
```

The only per-store values are the numeric `id` and the 20-character `Code`. It goes in the footer, so it shows on every page. The official placement rules are UNVERIFIED.

---

## 5. Step 3: Zarinpal merchant account and gateway

You can do the account and identity parts (3a) **any time, in parallel with eNamad.** The gateway request (3b) needs the eNamad.

### 3a. Account and identity level [P]

1. [ ] Sign up at zarinpal.com with first name, last name and the **owner's mobile number**, then enter the SMS code.
2. [ ] **Blue level:** name, national code and birth date. The mobile number must be registered to that national code.
3. [ ] **Silver level:** print and sign the verification form, upload the national ID card, and upload a selfie holding the signed form.
   - **The gateway needs silver.** The API rejects merchants below silver with error -16.
   - Gold (notarized signature) is optional.
4. [ ] Add the **settlement bank account (Sheba)** in the owner's name.

### 3b. Gateway request, after eNamad is issued

5. [ ] In the panel, request an **internet payment gateway (درگاه پرداخت)** [P]. It asks for:
   - website URL: **exactly the domain the eNamad was issued for**
   - activity category
   - **tax tracking code**
   - support phone number
   - settlement account
6. [ ] Zarinpal reviews the site, which takes about 24–48 hours [S].
7. [ ] When the gateway is active, copy the **Merchant ID**, a 36-character UUID like `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`, and send it to the developer.
8. [ ] In the gateway settings, add the **production server's IP address** if the developer asks. It is required for the reverse (cancel) feature [P].

### Fees and settlement (approximate, [P] on zarinpal.com/payment-gateway)

- No setup fee.
- **Commission:** 0.5% of each transaction, **capped at 16,000 Toman**, plus a fixed 500 Toman. The first month is free except for the Shaparak fee. Custom pricing is offered above about 100–150 transactions a day.
- **The merchant always pays the fee.** Passing it on to the buyer was removed in 1404.
- **Settlement:** by about 17:00 the next day by default. Daily, weekly, monthly and instant schedules are available.
- **Maximum 100,000,000 Toman per transaction** (error -41). The minimum is UNVERIFIED.

### Refunds: what the owner should know

- **Reverse (cancel) [P]:**
  - full amount only
  - only within **30 minutes** of payment
  - no fee
  - needs the server IP whitelisted
- **Partial or later refunds (استرداد):**
  - Zarinpal had a refund API (GraphQL with OAuth; partial amounts; PAYA or instant card methods; minimum 20,000 Rial).
  - It was **suspended on 18 Mordad 1404** by Central Bank order, with a "new structure" promised [P].
  - It is no longer in the current docs. **UNVERIFIED whether it is back.**
  - Ask Zarinpal support whether refunds are live, on what terms and what they cost. If you want the developer to use the refund API, you also need OAuth `client_id`/`client_secret` from Zarinpal support.
- Until then, plan to refund customers **by hand (bank transfer)** and mark the Order Refunded in admin. This matches ADR 0002 and issue #16.

---

## 6. Step 4: Kavenegar SMS account (any time, in parallel)

Kavenegar sends the sign-in Verification Codes (issue #4) and the order SMS (issue #9). It does not need eNamad (no requirement found, UNVERIFIED either way).

### Steps

1. [ ] Sign up at **console.kavenegar.com** with the owner's mobile number.
   - New accounts get free trial credit: 50,000 Rial according to the pricing page [P], although another page says 10,000 Rial.
   - New accounts also get one week of the Advanced plan free [P].
2. [ ] **Activate the account / verify identity** in the panel (احراز هویت). The exact documents are UNVERIFIED; expect national code, the mobile in your name, and company documents for a company [S].
   - Until the account is activated, it can only send test SMS **to the owner's own number** (error 501) [P].
3. [ ] **Buy the Advanced plan (سرویس پیشرفته), about 600,000 Toman a year** [P, undated pricing page]. The free Standard plan cannot send Verification Codes, because the verify/lookup API needs Advanced (error 426).
4. [ ] **Charge credit.** Credit is in Rial, is deducted per SMS and never expires. Filtered or failed messages are refunded [P].
   - Per-SMS prices are only shown in the panel. UNVERIFIED: roughly 12–17 Toman per SMS on service lines [S].
5. [ ] **Create the message templates** under **اعتبارسنجی → تعریف الگوی اعتبار سنجی**, and wait for Kavenegar to approve each one.
   - Approval time is UNVERIFIED. Plan for one or more working days.
   - Ask the developer for the final wording. Suggested templates:

| Template name (Latin, no spaces or dots) | Purpose | Example text (Persian) | Tokens |
|---|---|---|---|
| `verify` | Sign-in Verification Code (#4) | `کد ورود شما به [نام فروشگاه]: %token` | `%token` = code |
| `orderconfirmed` | Order placed (#9) | `[نام فروشگاه]: سفارش %token ثبت شد.` | `%token` = order number |
| `ordershipped` | Order shipped (#9) | `[نام فروشگاه]: سفارش %token ارسال شد. کد رهگیری: %token2` | `%token2` = Tracking Code |

   Template rules:
   - **Put the store name in every template.** Templates without it are reportedly rejected [S].
   - `%token`, `%token2` and `%token3` allow **no spaces**, up to 100 characters each. Only `%token10` (up to 5 spaces) and `%token20` (up to 8 spaces) allow spaces [P]. Order numbers and tracking codes must therefore have no spaces.
   - Templates can be SMS or voice call. Voice works only with numeric tokens [P].
   - Order notifications sent as lookup templates are used by Kavenegar's own WooCommerce plugin [P]. Approval is still case by case.

6. [ ] **No dedicated sender line is needed.** Templates (Verify Lookup) are sent over Kavenegar's own service lines, are not filtered by the operators' ad block list, and can fall back to a voice call [P].
   - A dedicated line costs from about 65,000 Toman one-time (1000-range) up to millions [P].
   - It is only worth buying if we later send free-text or marketing SMS.
7. [ ] Copy the **API key** from the panel (حساب من / My Account) and send it to the developer **privately**. Don't paste it into chat groups or email threads.
8. [ ] Under **تنظیمات → تنظیمات امنیتی**, add the **production server's IP** to the allowed-IP list, once the developer gives you the IP [P]. This stops a leaked key being used from elsewhere.

### Rules to keep in mind

- The regulator (CRA) bans mass advertising **or notification** SMS sent without the subscriber's prior consent, and requires "لغو۱۱" (reply 11 to opt out) on club or notification messages [S, cra.ir unreachable].
  - Whether that applies to one-to-one order SMS sent as templates is UNVERIFIED. Ask Kavenegar support.
  - Verification Codes are transactional, so they should not need it.
- **Do not use the store's SMS account for marketing** without separate consent. That is a different project.

---

## 7. Handover to the developer

Send these privately, for example in a password manager share. **Do not commit them to git.** The env var names below are **proposed**. The final names are settled in issues #3, #6 and #19, following the existing `src/env/serverEnv.ts` / `clientEnv.ts` pattern.

| Value | From | Proposed env var | Secret? | Notes |
|---|---|---|---|---|
| Final production domain | Owner | `NEXT_PUBLIC_FRONTEND_DOMAIN`, `BETTER_AUTH_URL` (already exist) | No | Must equal the eNamad and Zarinpal domain. Zarinpal rejects callbacks on any other domain (error -14) [P]. |
| eNamad `id` | eNamad badge code | `NEXT_PUBLIC_ENAMAD_ID` | No | Numeric. Issue #19 renders the official snippet in the footer. |
| eNamad `Code` | eNamad badge code | `NEXT_PUBLIC_ENAMAD_CODE` | No | 20 characters. Alternatively paste the whole snippet into a component, but env vars keep the template reusable. |
| Payment provider switch | Developer | `PAYMENT_PROVIDER` = `fake` \| `zarinpal` | No | Fake for development (issue #6). |
| Zarinpal Merchant ID | Zarinpal panel | `ZARINPAL_MERCHANT_ID` | Treat as secret | 36-character UUID. |
| Zarinpal sandbox flag | Developer | `ZARINPAL_SANDBOX` = `true` \| `false` | No | `true` uses `sandbox.zarinpal.com`, `false` uses `payment.zarinpal.com`. |
| Zarinpal OAuth client (only if refunds come back) | Zarinpal support | `ZARINPAL_CLIENT_ID`, `ZARINPAL_CLIENT_SECRET` | Yes | Not needed for the MVP. |
| SMS provider switch | Developer | `SMS_PROVIDER` = `fake` \| `kavenegar` | No | Fake for development (issue #3). |
| Kavenegar API key | Kavenegar panel | `KAVENEGAR_API_KEY` | **Yes** | Goes in the URL path: `https://api.kavenegar.com/v1/{KEY}/verify/lookup.json`. |
| Verification Code template | Kavenegar panel | `KAVENEGAR_TEMPLATE_VERIFY` | No | e.g. `verify`. Must be approved. |
| Order confirmed template | Kavenegar panel | `KAVENEGAR_TEMPLATE_ORDER_CONFIRMED` | No | e.g. `orderconfirmed`. |
| Order shipped template | Kavenegar panel | `KAVENEGAR_TEMPLATE_ORDER_SHIPPED` | No | e.g. `ordershipped`, with `%token2` = Tracking Code. |
| Sender line (optional) | Kavenegar panel | `KAVENEGAR_SENDER` | No | Not needed for templates. Only for the free-text `sms/send` endpoint. |
| Production server IP | Developer → owner | n/a | No | The owner whitelists it in Zarinpal (reverse) and Kavenegar (security settings). |

### Developer notes (technical facts found during research, [P])

**Zarinpal**

- Production endpoints:
  - `POST https://payment.zarinpal.com/pg/v4/payment/request.json`
  - redirect to `https://payment.zarinpal.com/pg/StartPay/{authority}`
  - `POST .../pg/v4/payment/verify.json`
  - also `inquiry.json`, `unVerified.json` and `reverse.json`
- **Sandbox:** same paths on `sandbox.zarinpal.com`. Any random UUID works as `merchant_id`, so **no account is needed to build issue #6 now**.
- **Request body:**
  - `amount`: integer. Send Rial and **always pass `currency: "IRR"`** explicitly, because the default is not documented.
  - `description`: required, at most 500 characters.
  - `callback_url`
  - `metadata`: `{ mobile, email, order_id }`
- **Verify:**
  - Verify must send the **same amount**, otherwise error -50.
  - The callback returns `?Authority=…&Status=OK|NOK`. Verify only on `OK`.
  - `100` = verified; `101` = already verified. The callback must be idempotent.
- **Authority:** 36 characters, starting with `A` (production) or `S` (sandbox).
- **Callback domain:** error -14 means the callback domain doesn't match the terminal. Local development therefore uses sandbox, and staging needs either sandbox or its own registered domain.
- **Paid but unverified:** whether such payments are auto-reversed, and when, is UNVERIFIED. Use `unVerified.json` in a reconciliation job if needed.

**Kavenegar**

- **Verify Lookup:** `GET https://api.kavenegar.com/v1/{KEY}/verify/lookup.json?receptor=09xxxxxxxxx&token=…&template=…` with optional `token2`, `token3`, `token10`, `token20`, `type=sms|call`.
- **Token characters:** error 431 means the token contains a space, newline or underscore.
- **No sandbox.** `account/config` has a `debugmode` that sends nothing (status 13).
- **Error codes:**
  - 401 account inactive
  - 403 bad key
  - 418 insufficient credit
  - 424 template not found or not approved
  - 426 needs the Advanced plan
  - 501 can only send to the owner's number
- **Delivery status:** poll `sms/status.json` (last 48 hours). Whether lookup messages trigger the per-line delivery callback is UNVERIFIED.

---

## 8. Suggested timeline (approximate)

| Week | Owner | Developer (in parallel) |
|---|---|---|
| 0 | Decide individual or company. Check the licence question on enamad.ir and mojavez.ir. Register the domain in the owner's name. Sign up for Kavenegar and Zarinpal; reach Zarinpal silver. | Build issues #3 and #6 against the fake providers and Zarinpal sandbox. |
| 0–2 | Get the virtual business licence if required (about 10+ days). Get the tax tracking code. | Deploy to the final domain with HTTPS. Finish #19 (legal pages, badge slot) and real products. |
| 2–3 | Apply for eNamad and receive the postal letter. Buy the Kavenegar Advanced plan and submit templates. | Fix anything reviewers flag. Wire the Kavenegar templates. |
| 3–4 | eNamad issued → Zarinpal gateway request → Merchant ID. Whitelist the server IP. | Add the badge, switch `PAYMENT_PROVIDER=zarinpal`, and run a real small payment plus a reverse within 30 minutes. |

---

## 9. Open questions to confirm from inside Iran

1. Is a **پروانه کسب مجازی** (mojavez.ir) required for a **new one-star** eNamad, or only for renewals and some categories? (enamad.ir)
2. The current **eNamad tariff** and validity: 1 or 2 years? (enamad.ir, تعرفه)
3. Where the **tax tracking code** comes from for the Zarinpal gateway form. (Zarinpal support, 021-45628000)
4. Whether Zarinpal **refunds (استرداد)** are live again, and their window, fee and API access. (Zarinpal support)
5. What eNamad reviewers expect from the **checkout's payment step** before a live gateway exists. (enamad.ir or Zarinpal support)
6. Kavenegar: the documents needed for activation, template approval time, current per-SMS price, and whether order notification templates need "لغو۱۱". (Kavenegar support)

## Sources

**eNamad and regulation**

- https://www.zarinpal.com/blog/اینماد-چیست/
- https://www.zarinpal.com/blog/دلایل-رد-شدن-اینماد/
- https://shopfa.com/read/how-receive-enamad
- https://daftareshoma.com/blog/اینماد-enamad/
- https://www.zoomit.ir/report/472541-enamad-renewal-payment-gateway-issues/
- https://www.zoomit.ir/tech-iran/380058-court-of-administrative-justice/
- https://www.eghtesadonline.com/fa/news/625252/

**Zarinpal**

- https://www.zarinpal.com/payment-gateway
- https://www.zarinpal.com/faq
- https://www.zarinpal.com/blog/سطح-عضویت-آبی/
- https://www.zarinpal.com/blog/درگاه-پرداخت-بدون-اینماد/
- https://www.zarinpal.com/blog/?p=7935 (refunds and Zarinlink paused, Mordad 1404)
- https://www.zarinpal.com/docs/paymentGateway/connectToGateway.html
- https://www.zarinpal.com/docs/paymentGateway/sandBox.html
- https://www.zarinpal.com/docs/paymentGateway/moreFeatures/reverse.html
- https://www.zarinpal.com/docs/paymentGateway/moreFeatures/currency.html
- https://www.zarinpal.com/docs/paymentGateway/errorList.html
- https://www.zarinpal.com/docs/apiDocs/auth.html

**Kavenegar**

- https://kavenegar.com/rest.html
- https://kavenegar.com/pricing.html
- https://kavenegar.com/sms/verification
- https://kavenegar.com/register-webservice-sms.html
- https://kavenegar.com/Extension/Woocommerce
- https://docs.kerasno.com/kavenegar/ [S]
- https://www.asriran.com/fa/news/1061240/ (CRA SMS consent rule) [S]
