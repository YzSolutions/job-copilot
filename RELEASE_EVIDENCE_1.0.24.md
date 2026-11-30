# Job CoPilot 1.0.24 — release evidence

Date: November 27, 2026

## Corrections

- A repeated résumé upload may use only a field explicitly identified as Resume/CV; it cannot fall back to Cover Letter.
- If the selected résumé is already present in the résumé section, Job CoPilot reports it as attached and does not upload again.
- A Country field containing the exact saved phone number is treated as Job CoPilot's earlier invalid value and may be repaired.
- Other existing Country answers remain protected from overwrite.

## Validation

- **PASS — Type safety:** `tsc --noEmit` completed without errors.
- **PASS — Automated behavior:** 69 tests passed, 0 failed.
- **PASS — Live diagnosis:** Steel Point's active Country control was confirmed as a React combobox with country options such as `United States+1`; after an attached résumé, the only remaining file input was confirmed to be `cover_letter`.
- **PENDING — Full release verification and live retry:** recorded after the final build and browser test.

## Safety boundary

- Job CoPilot still never clicks final Submit.
