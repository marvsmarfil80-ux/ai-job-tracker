# Save Job (Chrome extension)

Saves a job listing from any website into your local AI Job Tracker. Manifest V3, plain JavaScript, no build step, no libraries. It is loaded unpacked, so there is no store listing and no fee.

## What it does

1. You open a job listing and click the extension icon.
2. The popup shows which text it will send (your selection, the page's main content, or the whole page) and how many characters.
3. You click Extract. The backend asks the AI for a draft title, company and description. You can edit all three.
4. You click Save job. The job appears in Jobs to Apply with the source "Browser extension".

The extension never clicks, fills or submits anything on the job site. Saving or opening a listing is never "applied".

## Requirements

- The backend must be running on http://127.0.0.1:8000 (and PostgreSQL). The frontend (http://127.0.0.1:5173) is only needed for the "Open Jobs to Apply" link.
- The extension works only on the computer where the backend runs.

## Load it unpacked

1. Open chrome://extensions and turn on Developer mode.
2. Click Load unpacked and select this extension folder (the one that contains manifest.json). From Windows, the WSL path looks like \\wsl.localhost\Ubuntu\home\<your user>\projects\jobtracker\extension.
3. After any file change, click the reload icon on the extension card.

## Set the API key

1. Open the extension Options page (extension card, Details, Extension options).
2. Keep the Backend URL at http://127.0.0.1:8000. Only this address is accepted.
3. Paste your API key into the API key field and click Save. The key is never shown again; the page only says "Key saved". Leave the field empty to keep the saved key.
4. Click Test connection. It checks the backend and the key. It makes no AI call.

The key is stored only in chrome.storage.local of this browser and is sent only in the X-API-Key header to the Backend URL. It is not logged, shown or put in a URL.

## What is sent where

- Extract sends the page address and up to 4,000 characters of page text to POST /jobs/extract on your backend. The backend cleans the text and sends it to the AI (Groq). This is 1 real AI call and runs only when you click Extract.
- Save job sends the reviewed title, company, description and page address to POST /jobs with the source "extension".
- Nothing else is sent anywhere. The extension does not use your browsing history, cookies or other tabs.

## Page text rules

- If you selected at least 200 characters of text on the page, the selection is used.
- Otherwise the page's main or article element is used when it has at least 200 characters.
- Otherwise the whole page text is used.
- At most 4,000 characters are sent. If a page starts with menus, select the job description first.
- On linkedin.com, an address with a numeric currentJobId is saved as https://www.linkedin.com/jobs/view/<id>/.

## Limits

- At most 40 AI extractions per UTC day. They also count toward the daily scoring cap, because both use the same AI quota.
- If the page address is already saved, the backend answers "Job already exists" before any AI call, so a duplicate costs nothing.

## Optional fields

- I applied (off by default): after the job is saved, the extension creates the application with POST /applications only when you ticked the box.
- Employer email (optional): adds one email address to your allowed senders with the kind "application", so the Gmail sync reads that employer's emails. If the address already exists, the popup says so.

Status: these two optional steps are implemented but have not been tested against the real backend yet.

## Draft

The edited draft is kept in chrome.storage.session, so it survives closing the popup. It is cleared after Save or Clear, and it is discarded when the current tab has a different page address.

## Permissions

- activeTab and scripting: read the visible text of the active tab, only when you open the popup on it.
- storage: keep the Backend URL and API key (local) and the draft (session).
- host permission http://127.0.0.1:8000/*: talk to your backend.

There is no always-on content script and no other site access.
