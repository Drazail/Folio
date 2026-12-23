# Contributing to Folio

You can help by reporting a bug, improving a translation, testing the app on a phone or submitting a code change. Please follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Report a bug

Search [existing issues](https://github.com/Drazail/Folio/issues) first. Try to reproduce the problem in **Try the demo** and include the steps, what you expected and what happened. Mention the browser, device, language, time zone and storage provider when relevant.

Use fictional records. Remove customer information, private repository names, spreadsheet links, access tokens and request headers from screenshots and logs.

## Run locally

Fork [Folio](https://github.com/Drazail/Folio), then use Git, Node.js 24 and npm. Replace `YOUR-USERNAME` with your GitHub username.

```sh
git clone https://github.com/YOUR-USERNAME/Folio.git
cd Folio
git switch -c fix/invoice-balance
npm ci
npm run dev
```

Open the URL printed by Vite and choose **Try the demo**. The demo and automated tests run without provider credentials. See [Setup](docs/setup.md) for Google configuration and [Shared workspaces](docs/workspaces.md) for testing with a private repository.

## Make a change

- Follow the [architecture guide](docs/architecture.md). Keep business rules in pure functions under `src/domain`. Use Zustand for shared state and local React state for isolated interactions.
- Add a regression test for a bug or cover the new behavior. For accounting changes, check that currencies stay separate and edited entries count only once.
- Update [all translations](src/locales) when adding interface text. Preserve placeholders and check the [translation guide](docs/setup.md#add-a-translation).
- For interface changes, check phone and desktop layouts, including a right-to-left language. For sync changes, [test with two editors](docs/setup.md#check-with-two-editors) using disposable records.

## Verify and submit

```sh
npm run coverage
npm run build
```

[GitHub Actions](.github/workflows/ci.yml) runs these checks on pull requests targeting `main` and pushes to `main`. Coverage runs all tests and requires at least 95% line coverage, 95% function coverage and 90% branch coverage across the domain modules and Zustand store. The build checks TypeScript and bundles the app.

Open a pull request against `main`. Describe the problem, your solution and how you verified it. Link the relevant issue and include screenshots with fictional data for visible changes.

Contributions are covered by the [Apache License 2.0](LICENSE).
