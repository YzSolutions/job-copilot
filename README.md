# Job CoPilot

**A Chrome side panel for choosing a resume, tailoring one passage, and filling a job application. You review the answers and press Submit.**

Built by Yahya Zia · InDigitual Ventures · Version **1.0.24**

[Install](#install) · [Set up a fictional applicant](#set-up-a-fictional-applicant) · [Try the workflow shown in the video](#try-the-workflow-shown-in-the-video) · [Get updates](#get-the-latest-version) · [Troubleshooting](#troubleshooting)

## Install

**Quick install (no build needed):** [Download the public extension ZIP](https://github.com/YzSolutions/job-copilot/releases/download/v1.0.24/indigitual-hybrid-job-copilot-1.0.24.zip), extract it, and follow section C below. For cloud testing, extract the Private Judge ZIP from the private judging instructions instead. Use fictional data for both tests.

### Test each AI path

After installation, complete **Set up a fictional applicant** below. Open the fictional test page and click **Review this page**.

| Test | Steps | Successful result |
| --- | --- | --- |
| Local matching (public build) | On a Nano-capable computer, click **Refresh resume suggestions**. | A recommended resume and **ON DEVICE**. An unavailable model is not a successful local test. |
| Cloud tailoring (Private Judge build) | Select **Cloud first**, click **Prepare improved wording**, check the excerpts, then click **Approve online request**. | A proposed rewrite and **IN CLOUD**. **ON DEVICE** indicates local processing, not a successful cloud test. |

Choose **one** path. Use desktop Google Chrome **139 or newer**. A fresh Chrome profile is recommended for testing so personal resumes, saved answers, bookmarks, and autofill suggestions stay out of the demo.

| What you have | Start here | AI available |
| --- | --- | --- |
| This public GitHub repository | **A. Build the public extension** | On-device Gemini Nano on supported computers; no cloud fallback |
| A private judge ZIP supplied by the organizer | **B. Extract the judge build** | On-device Nano and App Check-protected cloud Gemini |

### A. Build the public extension

1. Install [Node.js](https://nodejs.org/en/download) with npm. The release was verified with **Node 24**. If you just installed it, open a new terminal.
2. [Download the source ZIP](https://github.com/YzSolutions/job-copilot/archive/refs/heads/main.zip) and **extract it**. Open a terminal in the extracted folder containing `package.json`. Alternatively, use Git:

   ```sh
   git clone https://github.com/YzSolutions/job-copilot.git
   cd job-copilot
   ```

3. Install the locked dependencies, run the automated checks, and build:

   ```sh
   npm ci
   npm run verify
   ```

4. After the checks pass, find the newly created **`dist`** folder. This is the folder Chrome needs. **Do not select the repository root**, even though it also contains a manifest. Continue to **C**.

### B. Extract the judge build

1. Obtain the **private judge ZIP** through the organizer's private testing instructions. It is deliberately not published here. No terminal, Node.js installation, or personal API key is needed for this path.
2. Extract it into a folder you will keep. Open that folder and locate **`manifest.json`, `panel.html`, and `background.js` together**. Continue to **C** with that folder. Do not share or record the ZIP contents; the package contains a judging credential.

### C. Install, turn on, and open Job CoPilot

1. Click Chrome’s **⋮** menu (upper right) → **Extensions → Manage extensions**. Shortcut: enter `chrome://extensions` in the address bar. Turn on **Developer mode** at the upper right so **Load unpacked** appears.
2. Click **Load unpacked**. Select the **folder**, not a ZIP, resume, or individual manifest. On Windows, press **Ctrl+L** in the folder picker, paste the folder path, press **Enter**, then click **Select Folder**.
3. On **Manage extensions**, find the **InDigitual Ventures — Job CoPilot** card (judges: select the one ending in **Private Judge**). Make sure the switch on that card is **On**. This switch enables the extension; it is separate from **Developer mode**.
4. Open a regular web page in a new tab. Click the **Extensions** puzzle-piece icon next to the address bar, then the **pin** next to the correct Job CoPilot entry. Click the newly pinned **Job CoPilot** toolbar icon. Its side panel should open on the right with **Apply** and **My details**.
5. Scroll to the panel footer. It should say **Public** or **Private Judge**. If both builds are installed, disable the one you are not testing on `chrome://extensions`; their icons look alike.

**Installed successfully?** The side panel opens and shows **Apply** and **My details**. Installation alone does not prove Nano is available or that a cloud request succeeded.

## Set up a fictional applicant

**For a full demo, import a real Word file containing fictional text.** The built-in sample text can demonstrate a rewrite, but does not provide a source document to export or upload.

1. In Word or another DOCX editor, create **Avery Lane - Business Architecture.docx**. Use separate paragraphs for the heading and experience. For example:

   > **Avery Lane | Business Architecture**  
   > Mapped current-state processes and facilitated stakeholder workshops for fictional healthcare clients.  
   > Translated operating needs into business capabilities and developed future-state roadmaps.

2. Optional: create **Avery Lane - Technical Delivery.docx** with this contrasting experience: “Coordinated software releases, incident response, and infrastructure delivery for fictional retail clients.” Two files make the recommendation easier to demonstrate; one is enough to test export.
3. In **My details → Resumes**, choose the DOCX files. Confirm the panel reports the expected number of **offline copies**. You can store up to five.
4. Under **Common application details**, enter fictional values such as **Avery Lane**, **avery@example.com**, and **202-555-0147**. Click **Save my details**. Avoid using real contact details or client information when testing.

## Try the workflow shown in the video

**For judges:** Watch the demo video in the Devpost submission, then use the steps below to try the same workflow yourself. You do not need to record anything or submit a real application. Use the fictional Northstar Health page even if the video shows a different posting.

Use the included **Northstar Health** job, not a real employer. The fictional page does not submit applications. The extension can still make an actual AI request in the private judge build.

| Step | What to click | What to look for |
| --- | --- | --- |
| **1 · Read the job** | In **Apply**, expand **AI status and test result** → **Open fictional test page**. With Northstar active, click **Review this page**. | The reviewed job should be **Senior Business Transformation Architect · Northstar Health**. If another employer appears, stop and review the correct tab. |
| **2 · Match the resume** | Click **Refresh resume suggestions**. | Look for the recommended resume, the reason, and the highlighted passage. When Nano runs the match, the result reads **ON DEVICE**. Scores and wording can vary. |
| **3 · Preview a rewrite** | In the **Private Judge** build, select **Cloud first**. Check the job requirements, resume passage, and verified experience. Click **Prepare improved wording**. | At **Approve what goes online**, inspect the actual excerpts. **Approve online request** sends the rewrite request; **Keep it offline** takes the local path if Nano is available. Check the resulting badge rather than assuming where it ran. |
| **4 · Create and attach** | Compare original and proposed wording. If accurate, click **Confirm changes and create resume**. Under **Resume for this job**, select the intended version and click **Upload selected resume**. | A new tailored DOCX is created; the original is unchanged. Verify the filename on the form or the extension's attachment confirmation. Selecting alone does not upload. |
| **5 · Fill and review** | Click **Fill application**. Follow the prompt when it encounters a question it cannot answer. | Check the known fields on the page. Answer the missing question where prompted and watch for the next step. Stop at **Review application** and verify the actual fields. Final Submit belongs to the applicant. |

**Skipping a rewrite?** Click **Use original resume**, then continue with upload and fill. For the **public build**, use Nano for suggestions and rewriting; the cloud consent sequence requires the private judge build.

### If local or cloud AI is unavailable

Use the **Resume AI mode** switch at the top of the side panel for **rewriting**:

- **Local rewrite not working?** In the **Private Judge** build, select **Cloud first**, click **Prepare improved wording**, review the excerpts, then choose **Approve online request**. A successful cloud result shows **IN CLOUD**.
- **Cloud rewrite not working?** Job CoPilot tries on-device Nano automatically when a cloud rewrite fails. If no wording appears, select **Local only** and click **Prepare improved wording** again. A successful local result shows **ON DEVICE**.
- **Neither works?** Choose **Use original resume** to skip rewriting. The **Public** build cannot switch to cloud.

Read the badge **after the proposed wording appears**: “Local AI: available” describes the device, not which model produced the result. Resume **matching** is separate: it starts locally and can fall back to cloud automatically in the judge build.

**What goes online?** The three-excerpt preview applies to a **rewrite**. The judge build also has a separate **matching fallback**: when local matching fails, cloud Gemini can process the job description and professional resume text. Do not use confidential resumes to test that path. The extension does not maintain a submitted-application history.

## Get the latest version

Unpacked extensions do **not** update just because you click **Reload**. First get the new files:

- **Public install using Git:** Open a terminal in your existing `job-copilot` folder. Run `git pull --ff-only`, then `npm ci`, then `npm run verify`. This rebuilds the same `dist` folder Chrome already uses.
- **Public install using GitHub’s source ZIP:** Download the [latest source from main](https://github.com/YzSolutions/job-copilot/archive/refs/heads/main.zip), extract it, and repeat the build steps in **A**. If the new `dist` is in a different folder, use **Load unpacked** on that new folder and turn off the older card.
- **Private judge install:** Get the updated private ZIP from the organizer. Extract it into the existing private extension folder, replacing the old build files. Do not replace it with the public ZIP.

Then go to **⋮ → Extensions → Manage extensions**, click the **Reload** (circular arrow) on the correct Job CoPilot card, refresh the fictional test tab, and reopen the side panel. Check the footer for the expected version **and** build label.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Manifest missing / extension failed to load** | Extract the ZIP first. For GitHub source, build before loading. Select the folder containing both the manifest and the built JavaScript, not Downloads or a resume folder. |
| **The footer says Public; cloud is unavailable** | This is intentional. Use the separately supplied **Private Judge** package for the hybrid demo; changing the toggle cannot enable cloud in the public build. |
| **Nano is unavailable or downloading** | Check **AI status and test result**. Chrome's minimum extension version does not guarantee device-model support. Allow an initial model download to finish if offered. Use fictional data if testing the judge fallback. |
| **Wording is not linked to a stored resume** | Import a fictional DOCX in **My details**, review Northstar again, then **Refresh resume suggestions**. Generate a new rewrite from the imported passage. Do **not** click **Load fictional judge demo** during the file-export test: that loads standalone sample text. |
| **Review is shown but a field is empty** | Inspect the actual form. Re-review the active job and run **Fill application**; do not treat the progress bar as proof of completion. |

## More information

- [Judge test checklist](JUDGE_TEST.md) · [End-to-end acceptance checklist](END_TO_END_TEST.md)
- [Pre-existing work disclosure](PREEXISTING_WORK.md) · [Apache-2.0 license](LICENSE)
- **Maintainers:** `npm run release` builds paired public/private packages when a registered `JOB_COPILOT_APP_CHECK_DEBUG_TOKEN` is supplied in the environment. Keep the judge artifact private and revoke the dedicated token after judging. Neither the token nor a private package is needed to build the public extension.
