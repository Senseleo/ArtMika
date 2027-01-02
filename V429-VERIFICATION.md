# ArtMika 4.2.9 source verification
The source tree adds a fixed, explicit system-browser entry for X and Pinterest. Windows dispatches their official HTTPS pages to the user's default browser; users may reuse sessions inside that browser. This does **not** establish ArtMika's independent WebView2 login or authorization to fetch private artwork. No cookies, profile data, secrets, tokens, browser extensions, external account calls or official login sessions are accessed for this feature.

Official OAuth references:
- X: https://docs.x.com/fundamentals/authentication/oauth-2-0/user-access-token
- Pinterest: https://developers.pinterest.com/docs/getting-started/set-up-authentication-and-authorization/
- Pinterest app approval: https://developers.pinterest.com/docs/getting-started/connect-app/

A new registered platform app, credentials, redirect configuration, correct scopes and API implementation would be necessary for a future official OAuth integration. No such app credentials are embedded or configured here.

Verification: synthetic C# handoff tests, packaged WebView2 UI-to-host mock dispatch using --self-test, existing JS regressions, native WebView2 lifecycle harness with synthetic localhost identity, updater transaction fixture. Mock shell launch deliberately avoids opening the owner's browser. No real external login or auto-update is claimed. No release has been published for this source update.
