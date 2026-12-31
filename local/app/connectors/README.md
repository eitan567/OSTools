# Desktop AI connectors

Open Settings → AI models. Vision, generation and prompt planning are independent. Choose a separate generator for a Gemini + fal.ai workflow. The last vision model is remembered per provider. Disabling a connector keeps its credentials and blocks use after saving. Switch its assigned roles first.

## Command-line tools on Windows

Open CLI connections, sign in with the provider's own terminal and refresh. Codex and Claude support a local sign-in check. Copilot reports installation only. Gemini CLI uses the saved Gemini API key for text requests, with API billing. Personal Google sign-in is available through Antigravity CLI. Test CLI sends a fixed text probe, which may consume quota. Use for prompts takes effect after saving. Set an optional model ID under Advanced. Preview prompts sends the brief to the selected provider. Image files are never attached to CLI requests.

OSTools looks for native binaries on PATH and in the user's .local/bin, supported npm installations, the Codex Windows Store app and an app-specific directory. To install the tested optional tools separately on Windows x64 using modern npm, run in PowerShell

    npm install --prefix "$env:LOCALAPPDATA/OSTools-Desktop/cli" --ignore-scripts --no-audit --save-exact @anthropic-ai/claude-code@2.1.358 @google/gemini-cli@0.74.1 @github/copilot@1.0.129

Account terms, model access and usage charges depend on each provider. IDE extensions are independent. OSTools does not read their credentials.

## Adding a connector

Register a manifest in index.mjs. Use a stable id, protocol, key names, supported roles and image IDs. For an OpenAI-compatible chat service add a fixed HTTPS base to openai.mjs. For a new protocol implement its request and response adapters in cloud.mjs and add mocked provider tests. CLI binaries and arguments are limited to the fixed server-side commands in cli.mjs. Only include non-secret metadata in manifests. Rebuild the desktop app after changes.

Run node --test provider.test.mjs cloud.test.mjs studio.test.mjs from local.

## Plugin permissions

The AI plugins panel lists bundled provider manifests. Each plugin declares the roles supported by its adapter. The workspace stores a subset in pluginRoles, keyed by provider ID. Legacy workspaces start with the declared capabilities. The selectors and server check the subset before use. Switch an assigned role to another provider before revoking it.

For a shared Google or OpenAI connection, choose Use vision connection and pick a generation model. Auto uses the default image endpoint. A provider change resets shared model overrides. For separate connections, choose Separate generator and select the image plugin. CLI plugins only accept text for prompt planning.

## Antigravity CLI

Install the official Google agy binary on PATH, in %LOCALAPPDATA%/agy/bin or in the private OSTools CLI folder. Tested with agy 1.6.7. Refresh status checks login --status, then models and usage --json. Quotas are model group allowances, not image counts. Select Use for prompts, choose a model or CLI default, and save settings. The planning adapter uses one streamed text turn in a temporary directory with plan mode and sandbox requested. Google manages account sessions and conversation retention. No image files or OSTools API keys are passed to agy.
