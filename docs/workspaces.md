---
title: Shared workspaces
---

A workspace holds one business's customers, invoices, payments and expenses in any supported currency. Choose a default currency when you create it. New workspaces start empty. Switching storage opens different books and does not copy your data.

Choose a storage provider on the welcome screen. From the demo, choose **Connect storage** or tap **Demo** on a phone. If you already have an invitation, [join your partner's workspace](#join-a-workspace).

## Google Sheets

1. Choose **Google Sheets → Create new Sheet**. If Google Sheets is unavailable, ask the site owner to [enable it](setup.md#enable-google-sheets).
2. Enter your business name, currency and optional contact details. Choose **Create Google Sheet** and sign in to the Google account that should own the file.
3. Choose **Open Sheet to share**. In Google's **Share** dialog, enter your partner's email and grant **Editor** access. Set general access to **Restricted**. Invite individual accounts. Folio checks for edit access and rejects files shared with groups, a domain or anyone with the link.
4. Send your partner the Folio website link and the spreadsheet name. They can now [open the shared Sheet](#join-a-workspace).

Folio checks the [Drive permissions](https://developers.google.com/workspace/drive/api/reference/rest/v3/permissions/list) before reading the ledger, including the read before saving. Broad sharing can still expose the underlying Sheet outside Folio. If Folio reports a privacy problem, correct the sharing settings in Drive.

Use Folio to enter records. Keep the **Folio** tab, headings, row order and IDs intact. Editors can change or delete the underlying rows, so limit access and keep backups.

## GitHub

Use a dedicated **private** repository on GitHub.com. The public Folio repository contains the application code. Anyone who can read the data repository can see the records and earlier versions in plain text.

1. [Create a private repository](https://github.com/new) and include a README so the default branch exists. For two editors, use an organization where both people are members with write access. GitHub [limits fine-grained tokens for outside and repository collaborators](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens). A personal private repository works for one editor.
2. [Create your own token](#create-a-github-token). In Folio, choose **GitHub → Set up new**.
3. Enter the repository URL or `owner/repository`, your token, business name, currency and optional contact details. Choose **Initialize workspace**. Folio creates `folio.json` on the default branch. If that file already exists, initialization stops.
4. Send your partner the Folio website link and repository name. Each editor uses their own token.

### Create a GitHub token

Each editor follows these steps in their own GitHub account. For example, if the private repository is `north-studio/books`, its owner is `north-studio` and its name is `books`.

1. Open [Generate new fine-grained personal access token](https://github.com/settings/personal-access-tokens/new). You can also go to **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Give the token a name such as `Folio books` and choose an expiration date.
3. Set **Resource owner** to the account or organization that owns the private data repository. In the example, select `north-studio`.
4. Under **Repository access**, choose **Only select repositories**. Open **Selected repositories** and select your private data repository. Leave the public Folio app repository out of the selection.
5. Under **Permissions**, add **Contents** under repository permissions and set it to **Read and write**. Check the settings against the table below.
6. Choose **Generate token**. Copy the token while it is visible and save it in a password manager. If GitHub marks it **Pending**, wait for the organization to approve it before connecting.

| Permission | Access | What Folio uses it for |
| --- | --- | --- |
| Contents | Read and write | [Read, create and update](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents) `folio.json` |
| Metadata | Read-only, included automatically | [Check the repository](https://docs.github.com/en/rest/repos/repos#get-a-repository) and find its default branch |
| All other repository, account and organization permissions | No access | Folio needs no additional permissions |

In Folio, choose **GitHub → Set up new** for a new workspace or **GitHub → Open existing** to reconnect. Enter your repository's full name (for example, `north-studio/books`) in **Private repository** and paste your token into **Personal access token**.

**Keep your token private.** Only enter it on a Folio site you trust. Never share it with your partner or put it in a URL, screenshot, source file or build setting. If a token leaks, delete it in [GitHub token settings](https://github.com/settings/personal-access-tokens) and create a replacement. Keep the repository private throughout its lifetime. Changing visibility can expose its entire history.

### Repository unavailable

GitHub can [return a 404 for a private repository](https://docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api#404-not-found-for-an-existing-resource) when the token lacks access, even if you can open the repository in your browser.

1. Open the private repository on GitHub. Copy the `owner/repository` portion of its address into Folio. Check that you picked the repository for your books.
2. Open [Fine-grained tokens](https://github.com/settings/personal-access-tokens) and select your token. Check its expiration, **Resource owner** and **Selected repositories**. If you created the repository after the token, make sure the new repository is selected.
3. For an organization, check that the token is approved and your account is a member with write access. GitHub [limits fine-grained tokens for outside collaborators](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#fine-grained-personal-access-tokens).
4. If Folio can open the repository but cannot save, check **Contents → Read and write** and whether your account can commit directly to the default branch.

If Folio reports that `folio.json` is missing, check the repository name first. For a fresh repository, [add a README](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes) to create the first commit, then choose **GitHub → Set up new**.

## Join a workspace

Open the Folio link you received and choose the storage provider. You will need access to the same file or repository as your partner.

| Your invitation | How to open the books |
| --- | --- |
| Google Sheet | Choose **Google Sheets → Open existing Sheet**. Sign in with the invited account and pick the file under **Shared with me**. |
| GitHub repository | [Create your own token](#create-a-github-token). Choose **GitHub → Open existing**, enter the repository and token, then choose **Open workspace**. |

Check the business name and currency before adding records. To stop sharing, remove access in Google Drive or GitHub. You can revoke a token in GitHub settings.

## Lock or sign out

Choose **Lock workspace** to return to the welcome screen immediately. **Workspace settings → Lock after inactivity** offers 5, 15, 30 or 60 minutes, or **Never**. The default is 15 minutes. Save your work before stepping away. A lock discards unsaved form changes, and an already submitted save can still reach the provider.

Both **Lock workspace** and **Sign out** clear the open books and credentials from this Folio tab. Reconnect to open them again. These controls leave your Google or GitHub browser session and provider permissions intact. On a shared computer, also sign out of the provider and close other open tabs. Anyone using the same browser profile can open the local demo, so keep real information out of it.

Folio relies on provider permissions. It stores readable records in the Sheet or private repository. People with direct access can read the data and its history. Use a trusted deployment and review who can access your storage.

## Reconnect and refresh

Shared workspaces need an internet connection. Folio keeps the connected records and access token in memory. Reloading opens the welcome screen. To resume work, [open your existing workspace](#join-a-workspace). Your saved records remain with the storage provider.

Folio reads the workspace before each save, when the window regains focus and every 30 seconds while the page is visible with dialogs closed. Choose **Refresh workspace** to check immediately. If a save times out, retry the unchanged entry in the same form or refresh and check **Transactions** before entering it again.

### How saves work

- **GitHub** stores the ledger in a UTF-8 JSON file. Each save adds an entry in one commit using the [Contents API](https://docs.github.com/en/rest/repos/contents). If another person saves first, Folio reloads the file, checks the new balance and retries up to twice. Folio limits the file to 5 MiB. Keep backups and avoid editing it by hand.
- **Google Sheets** appends one row per change using [RAW input](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append). Folio counts identical IDs once. Checking a balance and adding a row are separate requests. Coordinate payments against the same invoice and [review any warnings](recipes.md#correct-a-mistake).

Both providers use the new Folio v2 format. Create a fresh workspace for this version. Earlier formats are rejected. Edits append a revision referencing the previous entry ID. If two Sheet editors change the same version simultaneously, Folio counts the first revision and flags the conflict for review.

Both providers read the whole ledger. Amounts use integer minor units in storage. For example, enter `12.50` on a USD entry and Folio stores `1250`.
