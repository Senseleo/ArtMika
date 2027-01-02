# ArtMika account-session regression

Scope: isolated V4.2.6 candidate. No real account, cookie jar, favorites, or preference database was opened. The WebView2 test uses a localhost HTTP mock with synthetic cookie and storage markers.

## Evidence
- V4.2.5 JS baseline: node tests/session-state.test.cjs fails on the first ambiguous logged-out indication: previous verified login becomes expired.
- V4.2.6 JS: same test passes. Independent second negative indication at least 60 seconds later is required; explicit expiration is immediate; verification prompts are not sign-out proof; network errors are isolated; no auto-probe immediately after fresh restart, challenge, or active refresh; max two concurrent manual probes.
- Old native route (set ARTMIKA_QA_V425=1 in the test environment only): after disposing the last WebView2 login window and waiting 4 seconds, the mock persistent cookie was present, browser-session cookie absent; test exited 1.
- New route: same real WebView2 executable with retained idle, blank, non-private account controller. The same synthetic persistent and session-only cookies remain after disposing/reopening the site view; separate private guest profile sees neither and does not affect the account. Process restart under another exe filename retains persistent authentication and local storage; the synthetic session-only cookie legitimately expires, respecting the site's expiration policy. Mock server revocation remains visible. Test exited 0.

Run JS fixture: node tests/session-state.test.cjs

Run native test: Build against the same WebView2 SDK as the desktop app (both Microsoft.Web.WebView2 DLLs and WebView2Loader.dll next to the test executable); use csc with /platform:x64 /langversion:5 and System.Core, System.Drawing, System.Windows.Forms. Compile AccountSession.cs and tests/AccountSessionHarness.cs into tests/session-bin/AccountSessionHarness.exe; run node tests/session-webview.test.cjs. To reproduce old behavior, set ARTMIKA_QA_V425=1 in the test process environment.

Not verified against external authenticated services. If an external platform specifies a session-only lifetime, expires authentication, revokes credentials, requests MFA/CAPTCHA or invalidates its server-side session, this app must not change those controls. Users must complete the official verification flow.
