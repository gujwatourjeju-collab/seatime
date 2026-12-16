# Detail placement candidate (mock only)

This branch removes the legacy AdSense tag and fixed footer. It adds one in-flow card at the foot of the detailed tide view, beneath its data and after its actions. The existing weather sheet is unchanged; this candidate adds no second placement. The visual fixture illustrates ordering with both wave and sea-temperature fields. The mock never loads an SDK, creative, iframe, tracking code, or network request.

## Verify while serving this checkout on localhost
- Open `tests/ad-placement-preview.html?adPreview=1` on a loopback address. Change the plan to confirmed Free and the screen to Detail; then try Pro, unconfirmed, signed out, startup, simple, region transition.
- In the actual shell, `?adPreview=1` is granted only on loopback. The app only accepts a successful, current-session confirmed Free result from the existing plan RPC; the fixture is independent of that provider. Tide and weather for the current station and date need to be ready. Signed-out, stale/failed entitlement, Pro, startup, the simple view, the region picker, and transition are all excluded.
- The staging branch is not deployed; public hosts and native shells do not get the mock by default. The module itself is platform-neutral and read-only.

## Host integration (not implemented or enabled)
1. Keep the native wrappers' legacy web ad stripping. Do not restore the AdSense HTML snippet or use a publisher ID in JavaScript. Ship this module and the DOM mount as app assets when adapting the candidate; explicitly disable the mock in native builds even if a debug WebView happens to be on loopback.
2. Use the slot name `coastal_detail_inline` only. A future native host must validate the gate locally, use its own confirmed fresh Free entitlement (no default/cached value), and have an independent consent/request-eligibility check. Request only when the detailed screen and slot are actually foreground/visible. On navigation, pending entitlement, Pro, or consent revocation, cancel/destroy and ignore stale callbacks. Collapse on no fill. Never pass a user ID, location, or tide/forecast data to an ad adapter.
3. Keep a disabled remote/compile-time switch, run platform-policy/app-account review, update disclosures/privacy UX, and test with official test IDs and an approved tester account before enabling any network. For iOS ask tracking permission only if the reviewed implementation actually tracks; guard requested ads with native consent/policy gates independently of this mock. No actual network path is included here.
