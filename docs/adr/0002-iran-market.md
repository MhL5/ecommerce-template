# 0002 — Iran market: Persian, Toman, phone identity, provider adapters

Status: accepted (2026-12-09)

## Context

The app is both a real store and a template. The real store sells in Iran. The MVP was built with USD, English, email/password sign-in and a mock payment. Stripe and most international email/SMS services are unavailable in Iran, and local gateways and SMS providers are less reliable than international ones.

## Decision

- **One locale: Persian, right to left.** Dates use the Solar Hijri (Jalali) calendar and numbers use Persian digits, formatted with `Intl` and `fa-IR`. There is no i18n library; `next-intl` is removed.
- **Money is stored in Toman** as integers. It is converted to Rial (×10) only at the payment gateway boundary.
- **Prices include VAT.** There is no separate tax line.
- **Identity is the mobile number.** Sign-in is by SMS verification code, with an optional password as a fallback for when SMS is down. Sign-up and password reset always need a code. Email sign-in is removed for everyone; email is an optional profile field.
- **Guests check out with a mobile number.** Their Orders are linked to the account that later proves the same number.
- **Addresses are Iran-only**: province, city, street address, 10-digit postal code, recipient name and mobile.
- **Payment and SMS are behind provider adapters** (`PaymentProvider`, `SmsProvider`), each with a fake provider for development. Zarinpal and Kavenegar are the first real providers.
- **Notification SMS are best-effort.** A failed SMS is logged and never blocks or rolls back an Order.

## Consequences

- Moving to another market later means adding locales, a currency setting and an email channel. The adapters keep the payment and SMS parts of that work contained.
- If SMS is down, new people cannot sign up and nobody can reset a password. Only accounts with a password can sign in.
- Gateway refunds are only possible for a short window, so refunds are recorded by hand (see GLOSSARY: Refunded).
- Live payments need an eNamad trust seal, which is outside the code and can delay launch.
- Alternatives rejected:
  - USD/English with Stripe: not usable in Iran.
  - Email and password identity: it needs an email provider and does not match how local shoppers sign in.
  - Code-only sign-in: one SMS provider outage would lock everyone out.
