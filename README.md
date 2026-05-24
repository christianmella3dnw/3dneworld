# 3D Neworld Static Migration

Static migration of the current `3dneworld.com` WordPress site to Astro + Cloudflare Pages.

## Commands

```bash
npm install
npm test
npm run snapshot
npm run build
```

Cloudflare Pages settings:

- Build command: `npm run build`
- Output directory: `dist`
- Node version: `22.12.0` or newer

## Large Assets

Cloudflare Pages has a 25 MiB per-file asset limit. Files above that limit are moved to `r2-assets/` and rewritten to:

```text
https://assets.3dneworld.com/
```

Before production cutover, create a public R2 bucket with custom domain `assets.3dneworld.com` and upload the contents of `r2-assets/` preserving paths.

## Contact Form

The existing visual Contact Form 7 form is patched to post to `/api/contact`, implemented as a Cloudflare Pages Function.

Required Cloudflare environment variables:

```text
CONTACT_FROM_EMAIL=ventas@3dneworld.com
CONTACT_TO_EMAIL=ventas@3dneworld.com
ZOHO_ACCOUNT_ID=
ZOHO_CLIENT_ID=
ZOHO_CLIENT_SECRET=
ZOHO_REFRESH_TOKEN=
ZOHO_API_BASE_URL=https://mail.zoho.com
ZOHO_ACCOUNTS_BASE_URL=https://accounts.zoho.com
```

For Zoho EU accounts, use:

```text
ZOHO_API_BASE_URL=https://mail.zoho.eu
ZOHO_ACCOUNTS_BASE_URL=https://accounts.zoho.eu
```
