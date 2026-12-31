# Desktop AI connectors

Open My providers on the activity bar or Settings → AI models. Add a provider with +, select a connection, and choose a task and model. Add to list saves a candidate in the draft. Activate replaces the previous selection for just that task. Save settings to keep the draft. Saving and refreshing connections also persists assignments. The four task summaries show the selected model and connection, not verified availability.

Credentials stay in the existing workspace vault. Provider membership and inactive model rows live in providerShelf. Only the active assignments drive generation, prompt planning, recognition and metadata. When recognition and metadata share a connection and model, one call handles both. Otherwise the recognition provider receives the preview, then the metadata provider receives a text description. This may incur two charges. CLI adapters currently support prompt planning only.

## Command-line tools on Windows

Open CLI connections, sign in with the provider's own terminal and refresh. Codex and Claude support a local sign-in check. Copilot reports installation only. Gemini CLI uses the saved Gemini API key for text requests, with API billing. Personal Google sign-in is available through Antigravity CLI. Test CLI sends a fixed text probe, which may consume quota. Choose a model or enter an optional model ID in the provider card. Preview prompts sends the brief to the selected provider. Image files are never attached to CLI requests.

OSTools looks for native binaries on PATH and in the user's .local/bin, supported npm installations, the Codex Windows Store app and an app-specific directory. To install the tested optional tools separately on Windows x64 using modern npm, run in PowerShell

    npm install --prefix "$env:LOCALAPPDATA/OSTools-Desktop/cli" --ignore-scripts --no-audit --save-exact @anthropic-ai/claude-code@2.1.358 @google/gemini-cli@0.74.1 @github/copilot@1.0.129

Account terms, model access and usage charges depend on each provider. IDE extensions are independent. OSTools does not read their credentials.

## Adding a connector

Register a manifest in index.mjs. Use a stable id, protocol, key names, supported roles and image IDs. For an OpenAI-compatible chat service add a fixed HTTPS base to openai.mjs. For a new protocol implement its request and response adapters in cloud.mjs and add mocked provider tests. CLI binaries and arguments are limited to the fixed server-side commands in cli.mjs. Only include non-secret metadata in manifests. Rebuild the desktop app after changes.

Run node --test provider.test.mjs cloud.test.mjs studio.test.mjs from local.

## Plugin permissions

The AI plugins panel lists bundled provider manifests. Each plugin declares the roles supported by its adapter. The workspace stores a subset in pluginRoles, keyed by provider ID. Legacy workspaces start with the declared capabilities. The selectors and server check the subset before use. Switch an assigned role to another provider before revoking it.

To share one connection, assign a supported model from it to each task. To split tasks across connections, activate a row from another connection.

## Antigravity CLI

Install the official Google agy binary on PATH, in %LOCALAPPDATA%/agy/bin or in the private OSTools CLI folder. Tested with agy 1.6.7. Refresh status checks login --status, then models and usage --json. Quotas are model group allowances, not image counts. Select Prompts, choose a model or CLI default, add and activate the row, and save settings. The planning adapter uses one streamed text turn in a temporary directory with plan mode and sandbox requested. Google manages account sessions and conversation retention. No image files or OSTools API keys are passed to agy.
