---
title: Setup
---

If you already have a link to a Folio site, go straight to the [demo payment](../README.md#record-a-payment-in-the-demo). You only need to publish the website once for everyone who uses it.

## Publish without a terminal

You can put a copy of Folio online using GitHub and Netlify. You need an account with both services. This publishes the app code. Keep customer records and access tokens out of the website project.

1. Open [Drazail/Folio](https://github.com/Drazail/Folio). Check that you see `package.json` and the `src` folder. Choose **Fork**, then **Create fork** to copy the app to your GitHub account. If you own the repository, you can use it directly.
2. Sign in to [Netlify](https://app.netlify.com/). Choose **Add new project → Import a Git repository → GitHub**. Give Netlify access to the copy of the app you just made. Keep any private repository holding your books separate.
3. Select your copy of Folio. Check the settings below and deploy the project. You can enter these values in the website form.
4. Open the published HTTPS link. On the welcome screen, [try the demo](../README.md#record-a-payment-in-the-demo). Bookmark the link and send it to your partner.

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Node.js version | Set the environment variable `NODE_VERSION` to `24` |

The demo and [GitHub workspaces](workspaces.md#github) are ready at this point. Google Sheets stays disabled until the site owner [enables Google access](#enable-google-sheets).

For help with the hosting screens, see [GitHub forks](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo), [Netlify repository import](https://docs.netlify.com/start/quickstarts/deploy-from-repository/) and [Vite build settings](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/).

## Run locally

Install [Node.js 24](https://nodejs.org/) and Git, then follow the [installation steps](../README.md#installation). Open the URL Vite prints. Use localhost for development and HTTPS for a shared site. The app runs in the browser and calls the storage provider directly.

## Build and preview

```sh
npm run coverage
npm run build
npm run preview
```

The tests simulate GitHub and Google Sheets requests. The build checks TypeScript and writes static files to `dist/`. Serve that directory on an HTTPS static host. The relative asset paths support hosting under a repository path.

### Compact GitHub Pages build

Run `npm run build:pages` with Node 24. Publish the contents of `dist-pages/site/` under a path such as `/folio/`. Preview with `npm run preview -- --outDir dist-pages/site`. The build uses system fonts, minifies JavaScript and CSS, and includes license notices. The dashboard, dialogs and extra language files load when needed.

The Pages build ignores local `.env` files. GitHub storage and the demo work without configuration. To enable Google Sheets, supply the three public Google settings below in the build environment.

GitHub Pages handles gzip. For hosts that support precompressed assets, `dist-pages/precompressed/` contains matching `.gz` and `.br` files. CI limits the English welcome screen to 100 kB gzip and all HTML, JavaScript and CSS combined to 150 kB gzip. These are local compression estimates. Transfer sizes vary by host.

## Connect GitHub storage

GitHub storage works without deployment credentials. Each editor [creates a fine-grained personal access token](workspaces.md#create-a-github-token) for the private data repository and enters it in Folio when connecting. Keep tokens out of `.env`, hosting settings and the public app repository.

For two editors, use an organization-owned private repository where both editors are members with write access. If a token works for one editor only, [check the other editor's repository selection and approval status](workspaces.md#repository-unavailable).

## Enable Google Sheets

The site owner supplies the optional Google settings. Forks that deploy their own site need their own project for Google Sheets. The public app repository and deployed frontend must never contain customer records, user tokens, an OAuth client secret, or service account credentials.

1. In one [Google Cloud project](https://console.cloud.google.com/), enable the Google Sheets, Google Drive and Google Picker APIs.
2. Configure Google Auth Platform branding and audience. Use External for users outside your organization. While testing, add both accounts as test users. Before public use, configure the required public app information and privacy disclosures and publish the OAuth app following Google's review requirements.
3. Create a **Web application** OAuth client. Add each exact authorized JavaScript origin, including the local development port (for example `http://localhost:5173`) and production HTTPS origin. Omit paths. The app uses [Google Identity Services](https://developers.google.com/identity/oauth2/web/guides/use-token-model) and requests [drive.file](https://developers.google.com/workspace/sheets/api/scopes) for files created or selected with the app.
4. Create a browser API key restricted to the Google Picker API and the site's HTTP referrers. See the [Picker setup guide](https://developers.google.com/workspace/drive/picker/guides/overview).
5. Copy `.env.example` to `.env.local`. Set the three values below and restart Vite. On a static host set them in the build environment and rebuild. All Vite frontend values are visible to visitors.

| Variable | Value |
| --- | --- |
| VITE_GOOGLE_CLIENT_ID | Web OAuth client ID ending in apps.googleusercontent.com |
| VITE_GOOGLE_APP_ID | Numeric Google Cloud **project number** |
| VITE_GOOGLE_PICKER_KEY | Referrer-restricted browser key |

If sign-in fails, check that the origin matches the browser's address, including the port. Check test users, pop-up permissions, API restrictions and the project number. After changing build settings, redeploy.

## Add a translation

Copy [en.json](../src/locales/en.json) to a new language file in `src/locales`. Translate the values and keep the keys and placeholders such as `{amount}` intact. Register the language in [languages](../src/domain/locale.ts) and import its dictionary into [translations](../src/ledger.ts). Use the language's own name and a regional locale code. For a right-to-left language, also update the direction check in [lifecycle.ts](../src/app/lifecycle.ts).

Run `npm test` to check for missing messages and placeholders, then `npm run build`. Try the demo on a phone and a computer and check the print preview of an invoice.

## Check with two editors

Use a disposable workspace with no other records. Use the same currency for the three entries below. The [sharing guide](workspaces.md) covers both providers.

1. The first editor adds a customer, issues an invoice for 100 and records a payment of 40.
2. The second editor opens the same workspace and records an expense of 15.
3. Both editors choose **Refresh workspace**. On **Overview**, select **All time**.

Both screens should show 40 revenue, 15 expenses, 25 net profit and 60 outstanding. Reopen the same workspace after a reload and check the figures again.
