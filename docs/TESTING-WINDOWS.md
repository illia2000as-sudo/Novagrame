# Testing NOVAGRAM on Windows

## Start a test build

1. Open the repository's **Actions** tab.
2. Select **NOVAGRAM Windows test build**.
3. Select **Run workflow**, choose the `dev` branch, then start it.
4. Wait for the **Build NOVAGRAM for Windows x64** job to finish successfully.
5. Open that workflow run, scroll to **Artifacts**, and download **Novagrame-Windows-x64-Test**.
6. Extract the downloaded ZIP and run `Telegram.exe`.

The first build can take a long time because GitHub must download and compile the project's third-party libraries. Later builds can reuse cached dependencies.

## Telegram login mode

By default, the workflow uses Telegram's test API mode. This is suitable for checking that the program builds and opening the test environment, but it is not the normal production Telegram network.

To log in with a normal Telegram account, create your own API credentials at https://my.telegram.org and add these repository Actions secrets:

- `NOVAGRAM_API_ID`
- `NOVAGRAM_API_HASH`

In GitHub, open **Settings → Secrets and variables → Actions → New repository secret**. Add each value under its exact name. Never commit API credentials into source files or post them publicly.

When both secrets are present, the workflow uses them for the build. If neither is present, it uses test API mode. If only one is present, the workflow stops instead of producing a misconfigured build.

## Notes

- This is an unofficial community build based on Telegram Desktop.
- The workflow builds the Windows x64 Debug configuration for testing.
- The artifact contains the main application and updater executables.
- The workflow does not change Telegram's server-side gift inventory, prices, eligibility, or account permissions.
