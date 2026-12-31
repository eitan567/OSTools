# OSTools Flow for Chrome

1. In Chrome Extensions, turn on Developer mode and use Load unpacked to select this folder. Reload Flow after installation or an extension update.
2. Open a dedicated project on https://flow.google.com/ with an empty, visible agent composer. Verify the signed-in account. Keep the tab and desktop app open and avoid sending other prompts in this project during a run.
3. Under My providers → Google → Google Flow Browser, copy a pairing code. In this project's tab, open the extension popup, paste and connect. The code expires after five minutes. Pairing lasts up to eight hours or until the desktop app or browser session ends. Disconnect in the popup before pairing again.
4. Choose Image generation and a model, add and activate it and save settings. In Creation, check Automate with Chrome extension. Review the count and cost before starting. The agent receives model, ratio and resolution requests in text. Actual output depends on the account and Flow. The connector requests one image per turn.
5. Leave Google confirmations and verification to the user. On a quota pause check the conversation and quota before pressing Resume, which requests the current image again. If the original exists, stop and import it manually. Stopping cannot revoke an already submitted request.

The extension uses Chrome session storage and the desktop loopback address. It reads visible project controls and, when displayed, the account label. No Google password or cookie is needed. The downloads permission is used to name a new Flow image during an active original download. Keep the default Downloads directory. Files remain in Downloads/OSTools-Flow. A custom directory, missing referrer, unsupported language, changed UI, extension conflict or browser download prompt may require manual import. The assisted path remains available by leaving automation unchecked.

Only start generation if permitted by your account and the service. No anti-detection behavior, automated CAPTCHA handling, paywall bypass or automatic paid upgrades. For testing use node --test flow-bridge.test.mjs from the local folder.
