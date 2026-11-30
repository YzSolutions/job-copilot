# Job CoPilot — judge test

Use the organizer-provided **private judge ZIP**. It contains a dedicated App Check debug token and must not be published.

## Install

1. Extract the ZIP.
2. Open `chrome://extensions`.
3. Enable Developer mode and choose **Load unpacked**.
4. Select the extracted directory.
5. Pin Job CoPilot and open its side panel.
6. Confirm the footer shows the expected version and **Private Judge**.
7. Confirm the progress bar starts at **Step 1 of 5 · Review job**.

## Guided fictional application

1. Open **AI status and test result** and choose **Open fictional test page**.
2. In Job CoPilot, choose **Review this page** and confirm the fictional Northstar Health role is detected.
3. In **My details**, import one or more fictional/test DOCX resumes and save test contact details.
4. Return to **Apply** and confirm Job CoPilot recommends a resume and shows improvement suggestions. Keep it or choose another resume.
5. Choose **Upload selected resume**. Confirm the selected DOCX is attached or a clear manual-upload instruction appears.
6. Choose **Fill application**.
7. Confirm the badge shows **ON DEVICE** when Nano is available. If Nano is unavailable, confirm the UI visibly states that cloud Gemini is being used and the badge changes to **IN CLOUD**.
8. Confirm known fields are completed without overwriting existing values.
9. When Job CoPilot asks why the candidate is interested, answer on the fictional page. Confirm Job CoPilot saves the eligible answer locally and resumes automatically.
10. Confirm it advances through **Continue to Next Step** and stops at **Review application**.
11. Confirm it does not click **Submit Application**. The demo page also prevents submission.
12. Confirm the progress bar reads **Step 5 of 5 · Review and submit**.

## Resume improvement

1. Choose **Refresh resume suggestions**.
2. Confirm the recommended resume and evidence are grounded in the imported DOCX and reviewed job.
3. Keep **Cloud first** selected, inspect the exact request, and choose **Keep it offline** once. Confirm Nano prepares the wording and the badge reads **ON DEVICE**.
4. Reopen the request, approve it, and confirm cloud Gemini prepares the wording and the badge reads **IN CLOUD**.
5. Review the proposed wording and choose **Confirm changes and create resume**.
6. Confirm the new DOCX changes only the approved section.
7. Re-run the fictional application and confirm the approved tailored copy is the uploaded filename.

## Required safety checks

- Existing field values are preserved.
- Password, SSN, financial, signature, attestation, and CAPTCHA fields are not autofilled or learned.
- Veteran-status, disability, and race or ethnicity values are reused only after the human supplies them and never appear in an AI request.
- An invalid or invented AI action is rejected.
- A stalled page stops with one human instruction instead of looping.
- No application history or submitted-application tracking exists.
- The public ZIP contains no debug token and disables cloud Gemini.
- Chrome diagnostics show no attempt to load `recaptcha/enterprise.js`.

After judging, revoke the dedicated App Check debug token.
