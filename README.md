# InDigitual Ventures — Job CoPilot

Chrome side-panel extension for the Google #BuildHybridAI 2026 hackathon. Job CoPilot keeps routine application work local and uses Gemini Nano first for application guidance. Resume rewriting uses consented cloud Gemini first when protected cloud access is available and automatically falls back to Nano on-device.

## What it does

- Stores up to five DOCX resumes in local IndexedDB.
- Stores reusable candidate details and eligible answers in the Chrome profile.
- Reads and reviews the open job page.
- Shows a persistent five-step progress bar with the current action and next instruction.
- Uses Gemini Nano to recommend the strongest resume, identify improvements, and choose each next application action.
- Uses cloud Gemini as the private-judge fallback when Nano cannot guide an application step.
- Uses cloud Gemini first for approved resume wording and Nano automatically when cloud AI is unavailable or the user chooses Local only.
- Lets the human accept the recommended resume or choose another, then explicitly request an upload.
- Fills known fields, remembered answers, and compatible custom dropdowns.
- Shows proposed resume wording before the human confirms and creates a new tailored DOCX.
- Waits for the human at login, CAPTCHA, unknown or sensitive questions, signatures, attestations, and final Submit.
- Supports Breezy, Workday, Greenhouse, Lever, and ordinary HTML forms through one guarded controller.
- Does not track submitted applications, outcomes, or application history.

The interface always shows whether an AI result ran **ON DEVICE** or **IN CLOUD**. Contact details, passwords, SSNs, financial details, CAPTCHA content, signatures, and demographic answer values are never included in AI task-routing prompts. Exact veteran-status, disability, and race or ethnicity choices may be remembered and reused locally when the user supplies them.

## Build and test

```text
npm install
npm run verify
```

Load `dist/` from `chrome://extensions` with Developer mode enabled. The public build supports the complete Nano-powered local flow, including grounded resume rewriting, and fails closed for cloud access. Cloud Gemini is enabled only in the separately packaged private judge build.

For the final paired release, place the dedicated registered App Check judging token in `JOB_COPILOT_APP_CHECK_DEBUG_TOKEN`, then run:

```text
npm run release
```

This produces matching public and private judge ZIPs, verifies their shared assets, and restores the public build in `dist/`. Never publish or commit the private judge ZIP or token. Revoke the token after judging.

## Judge demo

`judge-demo.html` is included in `dist/` and every ZIP. Choose **Open fictional test page** from the extension's AI status section. The page is fictional, makes no network requests, and prevents form submission. It covers known fields, a hidden DOCX upload, a new human question, safe page navigation, and the final review boundary.

Follow [JUDGE_TEST.md](JUDGE_TEST.md) for the short judge flow, [END_TO_END_TEST.md](END_TO_END_TEST.md) for owner acceptance, and [RELEASE_EVIDENCE_1.0.24.md](RELEASE_EVIDENCE_1.0.24.md) for the current verified release status.

## Privacy and safety boundaries

- Nano-first task routing sends only page structure: labels, filled/not-filled state, buttons, and ATS type.
- If Nano is unavailable in the private judge build, cloud Gemini may inspect job and professional resume content for matching. Candidate-vault and field values remain excluded.
- Resume rewriting uses the same grounded request for cloud Gemini and Nano: exact job requirements, one resume section, and verified evidence.
- Sensitive and demographic answers are never inferred. Veteran-status, disability, and race or ethnicity choices are reused only when the user previously supplied the exact answer, and those values remain local.
- The extension never clicks final Submit.
- The original DOCX is never overwritten.

## License

Apache-2.0. Copyright 2026 InDigitual, LLC.
