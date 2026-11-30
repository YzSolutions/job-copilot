# Job CoPilot

**A Chrome side panel for choosing a resume, tailoring one passage, and filling a job application. You review the answers and press Submit.**

Built by Yahya Zia · InDigitual Ventures · Version **1.0.24**

[Install](#install) · [Set up a fictional applicant](#set-up-a-fictional-applicant) · [Run the demo](#run-the-demo) · [Record your own walkthrough](#record-your-own-walkthrough) · [Troubleshooting](#troubleshooting)

## Install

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

### C. Load it in Chrome

1. Type **`chrome://extensions`** in Chrome's address bar. Turn on **Developer mode** at the upper right.
2. Click **Load unpacked**. Select the **folder**, not a ZIP, resume, or individual manifest. On Windows, press **Ctrl+L** in the folder picker, paste the folder path, press **Enter**, then click **Select Folder**.
3. Open a regular browser tab. Click the **puzzle-piece** toolbar icon, pin **Job CoPilot**, then click its icon to open the side panel.
4. Scroll to the panel footer. It should say **Public** or **Private Judge**. If both builds are installed, disable the one you are not testing on `chrome://extensions`; their icons look alike.

**Installed successfully?** The side panel opens and shows **Apply** and **My details**. Installation alone does not prove Nano is available or that a cloud request succeeded.

## Set up a fictional applicant

**For a full demo, import a real Word file containing fictional text.** The built-in sample text can demonstrate a rewrite, but does not provide a source document to export or upload.

1. In Word or another DOCX editor, create **Avery Lane - Business Architecture.docx**. Use separate paragraphs for the heading and experience. For example:

   > **Avery Lane | Business Architecture**  
   > Mapped current-state processes and facilitated stakeholder workshops for fictional healthcare clients.  
   > Translated operating needs into business capabilities and developed future-state roadmaps.

2. Optional: create **Avery Lane - Technical Delivery.docx** with this contrasting experience: “Coordinated software releases, incident response, and infrastructure delivery for fictional retail clients.” Two files make the recommendation easier to demonstrate; one is enough to test export.
3. In **My details → Resumes**, choose the DOCX files. Confirm the panel reports the expected number of **offline copies**. You can store up to five.
4. Under **Common application details**, enter fictional values such as **Avery Lane**, **avery@example.com**, and **202-555-0147**. Click **Save my details**. Avoid using real contact details or client information when recording.

## Run the demo

Use the included **Northstar Health** job, not a real employer. The fictional page does not submit applications. The extension can still make an actual AI request in the private judge build.

| Step | What to click | What to look for |
| --- | --- | --- |
| **1 · Read the job** | In **Apply**, expand **AI status and test result** → **Open fictional test page**. With Northstar active, click **Review this page**. | The reviewed job should be **Senior Business Transformation Architect · Northstar Health**. If another employer appears, stop and review the correct tab. |
| **2 · Match the resume** | Click **Refresh resume suggestions**. | Look for the recommended resume, the reason, and the highlighted passage. When Nano runs the match, the result reads **ON DEVICE**. Scores and wording can vary. |
| **3 · Preview a rewrite** | In the **Private Judge** build, select **Cloud first**. Check the job requirements, resume passage, and verified experience. Click **Prepare improved wording**. | At **Approve what goes online**, inspect the actual excerpts. **Approve online request** sends the rewrite request; **Keep it offline** takes the local path if Nano is available. Check the resulting badge rather than assuming where it ran. |
| **4 · Create and attach** | Compare original and proposed wording. If accurate, click **Confirm changes and create resume**. Under **Resume for this job**, select the intended version and click **Upload selected resume**. | A new tailored DOCX is created; the original is unchanged. Verify the filename on the form or the extension's attachment confirmation. Selecting alone does not upload. |
| **5 · Fill and review** | Click **Fill application**. Follow the prompt when it encounters a question it cannot answer. | Check the known fields on the page. Answer the missing question where prompted and watch for the next step. Stop at **Review application** and verify the actual fields. Final Submit belongs to the applicant. |

**Skipping a rewrite?** Click **Use original resume**, then continue with upload and fill. For the **public build**, use Nano for suggestions and rewriting; the cloud consent sequence requires the private judge build.

**What goes online?** The three-excerpt preview applies to a **rewrite**. The judge build also has a separate **matching fallback**: when local matching fails, cloud Gemini can process the job description and professional resume text. Do not use confidential resumes to test that path. The extension does not maintain a submitted-application history.

## Record your own walkthrough

Aim for **2:15–2:40**. Record the Chrome window at **1920×1080, 30 fps** with the fictional job on the left and the enlarged extension panel on the right. Make a 10-second test first and play it back: both the page and panel must be readable. Hide bookmarks, notifications, and personal profile details; import the fictional files before recording if the file picker would reveal private folders.

| Time | Record this live | Narration cue |
| --- | --- | --- |
| **0:00–0:25** | Show Northstar and the fictional resumes saved in **My details**. | “I keep different resumes for different jobs. I only need to set them up once.” |
| **0:25–0:55** | Review the job, then show the recommendation and actual inference badge. | Explain why the recommended resume fits this posting. |
| **0:55–1:35** | Hold on the rewrite consent preview. Approve the fictional excerpts, then show the returned wording and actual badge. | “I can see what would leave my device before I approve it.” Only say the cloud ran if the result says **IN CLOUD**. |
| **1:35–2:05** | Confirm an edit, select the tailored copy, attach it, and show the filename. | “Choosing a resume and sending it to the form are separate actions.” |
| **2:05–2:35** | Fill the form. Show one unknown question, the human answer, and the next step. End at review. | “Job CoPilot asks instead of guessing. I review the answers. I press Submit.” Do not click Submit for the video. |

**Before sharing:** Play it once muted. Can a viewer tell which resume was recommended, what the applicant approved, and where the human took over? Check pauses and single frames for private text. Never show a judge token, private ZIP contents, or real applicant details.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Manifest missing / extension failed to load** | Extract the ZIP first. For GitHub source, build before loading. Select the folder containing both the manifest and the built JavaScript, not Downloads or a resume folder. |
| **The footer says Public; cloud is unavailable** | This is intentional. Use the separately supplied **Private Judge** package for the hybrid demo; changing the toggle cannot enable cloud in the public build. |
| **Nano is unavailable or downloading** | Check **AI status and test result**. Chrome's minimum extension version does not guarantee device-model support. Allow an initial model download to finish if offered. Use fictional data if testing the judge fallback. |
| **Wording is not linked to a stored resume** | Import a fictional DOCX in **My details**, review Northstar again, then **Refresh resume suggestions**. Generate a new rewrite from the imported passage. Do **not** click **Load fictional judge demo** during the file-export test: that loads standalone sample text. |
| **Review is shown but a field is empty** | Inspect the actual form. Re-review the active job and run **Fill application**; do not treat the progress bar as proof of completion. |
| **Testing updated code** | Rebuild with `npm run verify`, click **Reload** on the public extension card, refresh the test tab, and reopen the panel. For judges, reload the extracted updated **judge** package instead. |

## More information

- [Judge test checklist](JUDGE_TEST.md) · [End-to-end acceptance checklist](END_TO_END_TEST.md)
- [Pre-existing work disclosure](PREEXISTING_WORK.md) · [Apache-2.0 license](LICENSE)
- **Maintainers:** `npm run release` builds paired public/private packages when a registered `JOB_COPILOT_APP_CHECK_DEBUG_TOKEN` is supplied in the environment. Keep the judge artifact private and revoke the dedicated token after judging. Neither the token nor a private package is needed to build the public extension.
