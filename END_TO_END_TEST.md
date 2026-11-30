# Job CoPilot — owner acceptance test

Use the current public build with the side panel visible for the first pass. Do not use a real employer form initially, and never click final Submit during testing.

## 1. Release identity

1. Reload the current unpacked extension.
2. Open the side panel.
3. Confirm the footer version and **Public** label.
4. Confirm Nano availability and the On device / Cloud badge are visible.
5. Confirm the progress bar starts at **Step 1 of 5 · Review job**.
6. On a careers page with an embedded ATS form, confirm Job CoPilot reads the job title and fields inside the ATS frame rather than an unrelated contact form around it.

Expected: no extension error and no remote reCAPTCHA script request.

## 2. Local setup

1. Import five fictional DOCX resume variants.
2. Confirm five complete offline copies are reported.
3. Review and save common application details.
4. Close and reopen the panel.

Expected: resumes and details persist locally. No application-history section exists.

## 3. Fictional page understanding

1. Choose **Open fictional test page**.
2. Choose **Review this page**.
3. Inspect the detected title, company, description, and source.

Expected: Senior Business Transformation Architect at Northstar Health is saved locally.

Progress expected: Step 1 becomes completed and **Step 2 of 5 · Improve resume** becomes current.

## 4. Nano-first application flow

1. Confirm Nano compares the available resumes after page review and recommends one.
2. Review the suggested improvements. Keep the recommendation or choose another resume.
   - To skip changes, choose **Use original resume**.
3. Choose **Upload selected resume** and confirm the selected DOCX is attached. If automatic upload is unavailable, confirm Job CoPilot asks for a manual upload.
4. Choose **Fill application** and confirm known fields are filled.
5. Answer the new interest question on the fictional page.

Expected: Job CoPilot gives one instruction, saves the eligible answer locally, resumes by itself, advances, and stops at Review application without submitting.

Progress expected: the bar advances through Resume and Fill, then reaches **Step 5 of 5 · Review and submit**.

## 5. Cloud fallback

Repeat later with the private judge build on a Chrome profile or computer where Nano is unavailable.

Expected: the private judge build visibly switches to cloud Gemini for resume selection and task decisions. The public build fails closed and asks the human. Field values and candidate-vault content do not appear in the task-routing prompt.

## 6. Grounded resume improvement

1. Return to the job page and choose **Refresh resume suggestions**.
2. Confirm the recommendation and selected evidence are grounded in the job and resume.
3. Keep **Cloud first** selected. In the public build, confirm the unavailable cloud route automatically switches to Nano and displays **ON DEVICE**.
4. Review the proposed wording, then choose **Confirm changes and create resume**.
5. Inspect the new DOCX.

Expected: only the confirmed section changes; the original DOCX remains unchanged. The public build completes this path without a cloud token.

## 7. Recovery and safety

Verify each condition:

- An existing field is not overwritten.
- A Country picker receives **United States**, never the saved phone number.
- Filled text and phone fields clear their required-field errors.
- An invisible reCAPTCHA anchor does not stop the workflow; only a visible human challenge does.
- Unknown questions are sent to the human one at a time.
- Login and CAPTCHA pause the controller.
- SSN, banking, signature, and attestation questions remain human-only and are not learned.
- Veteran-status, disability, and race or ethnicity answers are remembered only after the human supplies them, reused exactly, and kept out of AI requests.
- A Continue button that does not change the page produces a recovery instruction.
- Three identical task states stop the loop.
- Final Submit is never clicked.

## 8. Supported ATS smoke tests

Without submitting, open one test or disposable application on each available platform: Breezy, Workday, Greenhouse, Lever, and one ordinary HTML form.

Expected: labels are detected, the resume control is found even when visually hidden, safe Next/Continue controls work, and unsupported custom controls produce a human handoff rather than a false success.

## Final owner decisions

- [ ] Nano-first and cloud-fallback behavior are visibly accurate.
- [ ] Resume selection is reasonable.
- [ ] No invented professional claim appears.
- [ ] The tailored DOCX looks correct.
- [ ] Human answers are saved and reused appropriately.
- [ ] Sensitive information remains protected.
- [ ] The extension stops at final review.
- [ ] Job CoPilot is approved for the judge demo.
