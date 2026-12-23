# Folio

[![CI](https://github.com/Drazail/Folio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Drazail/Folio/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache_2.0-blue.svg)](LICENSE)

Folio is a free, open-source bookkeeping app for your phone or computer. Create shared workspaces with friends and colleagues. Folio saves your books in the cloud using a Google Sheet or a private GitHub repository you control. There's no server to set up or maintain.

Issue invoices, record payments and see what customers still owe. Track expenses alongside sales and [check your profit or loss](docs/recipes.md#read-the-profit-and-loss-report) for the month.

[Quick start for non-programmers](#quick-start-for-non-programmers) · [Shared workspaces](docs/workspaces.md) · [Installation](#installation) · [Documentation](#documentation)

## Quick start for non-programmers

Open the Folio link your partner sent you in a browser. If you're starting from this GitHub page, you can [publish your own copy without writing code](docs/setup.md#publish-without-a-terminal).

### Record a payment in the demo

Choose **Try the demo** on the welcome screen. **North Studio** uses fictional customers. You can try it without signing in. On a phone, tap the menu at the top to find **Invoices**.

1. Open **Invoices** and select **INV-1023** for **Luna Creative**. The customer has already paid **$800** of the **$1,600** total.
2. Choose **Record payment**. Replace the suggested amount with `200` and keep today's date.
3. Choose **Record payment** again. **Balance due** should now read **$600.00**.

Folio counts the $200 as revenue. Use **Add revenue** for a sale without an invoice. Entering the same payment both ways would count it twice.

Demo changes stay in this browser. **Workspace settings → Reset demo** restores the sample records and discards your practice entries.

### Start your own books

Choose **GitHub** or **Google Sheets** on the welcome screen. From the demo, choose **Connect storage** in the sidebar or tap **Demo** on a phone.

| What you have | What to choose |
| --- | --- |
| A Google account and a site with Google Sheets enabled | [Google Sheets → Create new Sheet](docs/workspaces.md#google-sheets) |
| A private GitHub repository for your records | [Create a GitHub token](docs/workspaces.md#create-a-github-token), then choose **GitHub → Set up new** |
| A workspace someone already shared with you | [Open existing Sheet or Open existing](docs/workspaces.md#join-a-workspace) |

**Only one person creates the workspace.** Share access to the Sheet or private repository with your partner. Each person signs in separately. The website link opens the welcome screen. Each person needs access to the private repository or restricted Sheet to see your books. Connected workspaces [lock after 15 minutes of inactivity](docs/workspaces.md#lock-or-sign-out) by default.

### Connect a private GitHub repository

1. [Create a fine-grained token](https://github.com/settings/personal-access-tokens/new) in your own GitHub account. Choose the owner of the private repository that holds your books.
2. Under **Repository access**, choose **Only select repositories** and select that private repository. Give **Contents** read and write access. Leave **Metadata** at read-only and all other permissions off.
3. In Folio, choose **GitHub → Set up new** for the first setup or **GitHub → Open existing** if the repository already contains `folio.json`. Enter the repository as `owner/repository` and paste the token into **Personal access token**.

Each editor needs their own token. Keep it private. See the [step-by-step token guide](docs/workspaces.md#create-a-github-token) or [troubleshoot “Repository unavailable”](docs/workspaces.md#repository-unavailable).

### Work with several currencies

Choose a default when you create the workspace. You can [choose another currency](docs/recipes.md#work-with-several-currencies) on a sale, expense or invoice. Folio keeps each currency's totals separate and never applies exchange rates. Select a currency on **Overview** to see its charts.

### Choose your language and time zone

Select the language near the bottom of the sidebar. On a phone, tap the language icon at the top. Folio starts with your device settings and remembers your choices in this browser. Your partner can use a different language on the same books.

Folio supports English, فارسی, Español, 中文（简体）, 한국어, Deutsch, Français, Português (Brasil) and العربية. [See how time zones affect reports and invoices](docs/recipes.md#language-and-time-zone).

## Installation

For local development, use Git, Node.js 24 and npm.

```sh
git clone https://github.com/Drazail/Folio.git
cd Folio
npm ci
npm run dev
```

Open the local URL printed by Vite. The demo and GitHub storage work without an environment file. To enable Google Sheets, [configure Google access](docs/setup.md#enable-google-sheets) before starting Vite.

## Documentation

- [Setup](docs/setup.md) — publish a site, run Folio locally and configure Google sign-in.
- [Shared workspaces](docs/workspaces.md) — invite a second editor, reconnect and check where records are saved.
- [Everyday tasks](docs/recipes.md) — add a customer, issue a PDF invoice, correct a payment and read a cash-basis report.

## Contributing

See the [contributing guide](CONTRIBUTING.md) for local setup, tests and pull requests. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md) and use fictional records in reports and screenshots.

## License

Folio is licensed under the [Apache License 2.0](LICENSE).
