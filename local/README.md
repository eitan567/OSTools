# OSTools local workspace

Open Start-OSTools.cmd with Node.js 24 and npm on Windows. Keep the server on loopback. SQLite and images stay in %LOCALAPPDATA%/OSTools/data. Development from local/ uses npm ci, npm run build, npm test and npm start. Set OST_DATA to change storage. Rebuild after code changes.

## Sign in and settings

Create a password of 10–256 characters on first launch. This is one local workspace with one active session lasting up to 12 hours. Starting the server again requires signing in. Keep the password safe. There is no email reset. Sign-in protects the application routes. Image files and metadata on disk remain readable to your operating system account. Settings entered through the UI are encrypted in SQLite. Keep backups private.

Open Settings to choose the default layout, row spacing, export size, provider, model, credentials and SFTP destination. Blank credential fields preserve saved values. Values saved in the UI take precedence over .env.local. On narrow screens Auto displays cards. Select a filename or thumbnail to compare original and export names.

## CSV workflow

Import JPEG, opaque PNG/WebP or ZIP and one or more UTF-8 comma-separated CSV files together, or import images first. Required columns are Filename, Title, Keywords, Category (1–21). Releases is optional. Quote comma-separated keywords. Example:

    Filename,Title,Keywords,Category,Releases
    park.jpg,Green park,"trees, grass",11,

Use original basenames for new imports or the displayed JPEG names for older records. Ambiguous or missing matches and conflicting entries abort the entire metadata change. Imported images remain available. Up to 5000 rows and 50 MB per CSV batch. Only these five columns are exported. CSV rows are protected from AI and can be updated by importing another CSV. Unmatched images stay pending unless previously analyzed. Select ready rows to export processed JPEGs and a single Metadata-1.csv.

## Edit a field

Click a title, keyword list or category in the table or image details. Save applies only that field. Cancel discards the draft. Categories appear by name and export as numeric IDs. Use the circular arrow to request an AI suggestion for one field. Confirm the preview transfer, then review and save or cancel. Explicit field edits are allowed for CSV records. Bulk AI replacement remains blocked for those records.

The keyword preview shows two rows. Open it to edit the full list. Click a tag to replace it, use × to remove it, or paste comma-separated phrases. Suggestions come from existing library keywords. Use the arrows and Enter to choose a suggestion.

## Export filenames

Use Rename imported after importing images or CSV files, or select rows and choose Rename selected. Start from titles, type your own names, or confirm an AI preview request. Check the final names and choose Apply names. The export uses lowercase English letters, numbers and hyphens, with numeric suffixes for collisions. Only JPEG export names and corresponding CSV filenames change. Later imports match the original basename, internal JPEG name or current export name.

## Optional external connections

On Windows the Google account option uses the private CLI under %LOCALAPPDATA%/OSTools/GoogleCLI/google-cloud-sdk. Set OST_GOOGLE_LOGIN=1 and GOOGLE_CLOUD_PROJECT in .env.local to prefill this mode on a fresh installation. Choose Settings → AI models → Google account → Sign in with Google. Complete Google's consent in the browser. Sign-in makes no model request. Save & test connection sends a generated color sample and may incur charges.

The Google CLI stores its own login in %LOCALAPPDATA%/OSTools/google-auth under your Windows account, outside the encrypted OSTools settings. Signing out of OSTools leaves that Google login available. To revoke it in PowerShell, run:

```powershell
$env:CLOUDSDK_CONFIG = Join-Path $env:LOCALAPPDATA 'OSTools/google-auth'
& "$env:LOCALAPPDATA/OSTools/GoogleCLI/google-cloud-sdk/bin/gcloud.cmd" auth application-default revoke
```

In Settings → AI models select a Google model or type an ID. The list is a shortlist, not a query of your project permissions. Standard Vertex AI accepts a short-lived OAuth token or a service account JSON key. The app stores the selected key material in encrypted local settings. The Google auth library obtains access tokens. Express mode has a separate API key field. Save & test connection saves the form and sends a generated 128-pixel color sample to the selected provider. This can incur usage charges. A successful test describes that request only. Retest after changing settings or refreshing credentials.

For optional file-based configuration copy settings.example to .env.local. Restart after edits. Set only the variables for the service in use. Select a provider and enter its vision model ID. Vertex uses GOOGLE_CLOUD_PROJECT, GOOGLE_CLOUD_LOCATION and a short-lived VERTEX_ACCESS_TOKEN (refresh manually). Vertex Express uses VERTEX_API_KEY. Other services use their corresponding API key. Custom requires an HTTPS OpenAI-compatible base URL including the version, without /chat/completions.

Analysis requires confirmation and sends resized JPEG previews to the selected provider. The default is 1024 px on the long side. Select specific rows or analyze pending items. Check accuracy and rights before export.

SFTP requires host, user, a trusted SHA256: fingerprint obtained from the server operator and either password or private key path. Use forward slashes for paths. Confirm the destination before sending. The server must allow creating a new subfolder under SFTP_DIR. Interrupted transfers may leave partial folders. No automatic uploads.

## Create images

In Settings → AI models, set the vision provider and credentials. Settings → Creation controls prompt writing, generation and batch defaults. Auto follows the vision provider (Nano Banana 3 for Google or GPT-Image-2.6 Sunburst for OpenAI). For another provider choose an explicit generation service. API billing and quotas are separate from browser subscriptions. Check project access before running a batch.

In Create images, leave the brief empty for recommendations or enter a topic. A single nonempty brief goes directly to generation unless you preview prompts. Multi-image batches plan distinctive variations in groups of up to 20 prompts (100 images total, at most 10 variations per topic). Discover topics & styles offers curated ideas and optional live web research with a search-enabled Gemini or OpenAI writer. A Stock API key enables ranked Adobe previews. Only the search term goes to Adobe Stock search. Selected titles can inform subject ideas. Reference images are never sent for generation. You can edit suggestions before running. Maintain this browser tab during processing. Each successful result is stored immediately. To avoid duplicate charges after interruption, inspect the library before retrying. ZIP export is optional. SFTP always requires a separate confirmation.

Vertex Imagen cloud upscaling sends full JPEGs, uses the saved Vertex credentials and region (us-central1 when set to global), and chooses the smallest 2×, 3× or 4× factor that reaches the target within 17 MP. Nano Banana 3 uses the global endpoint on Vertex. Local operations include JPEG conversion, previews, resizing and ZIP packaging. No local inference engine is required.
