import test from "node:test";
import assert from "node:assert/strict";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { createTailoredDocx, mergeResumes, parseDocxBytes, replaceDocxSection, tailoredResumeFileName } from "../dist-test/docx.js";
import { parseLocalTailoringPlan } from "../dist-test/prompts.js";

test("demo rewrite links to a real DOCX paragraph without rewriting its project header or next role", () => {
  const lines = ["Northstar Health | Transformation", "Mapped current-state processes and facilitated workshops for healthcare clients.", "Separate role: financial operations."];
  const source = zipSync({"word/document.xml": strToU8("<w:document><w:body>" + lines.map(t => "<w:p><w:r><w:t>" + t + "</w:t></w:r></w:p>").join("") + "</w:body></w:document>")});
  const resume = parseDocxBytes(source, "Fictional.docx");
  const job = "Map current-state processes and facilitate workshops for healthcare clients.";
  const plan = parseLocalTailoringPlan(JSON.stringify({professionalProfile:"Consultant",skills:[],jobRequirement:job,sectionText:lines.slice(0,2).join(" "),verifiedEvidence:lines[1],reason:"Relevant workshops"}), job, resume);
  assert.equal(plan.sectionText, lines[1]);
  const revised = "Facilitated healthcare workshops and mapped current-state processes.";
  const out = createTailoredDocx(source, "Fictional.docx", plan.sectionText, revised);
  assert.equal(parseDocxBytes(out, "Updated.docx").professionalText, [lines[0], revised, lines[2]].join("\n"));
});

test("DOCX parser extracts local resume text and decodes XML", () => {
  const bytes = zipSync({
    "word/document.xml": strToU8('<w:document><w:body><w:p><w:r><w:t>Business &amp; Process</w:t></w:r></w:p><w:p><w:r><w:t>Healthcare</w:t></w:r></w:p></w:body></w:document>')
  });
  const resume = parseDocxBytes(bytes, "Business_Architect.docx");
  assert.equal(resume.label, "Business Architect");
  assert.equal(resume.professionalText, "Business & Process\nHealthcare");
  assert.equal(resume.fileName, "Business_Architect.docx");
  assert.match(resume.id, /^resume-[a-z0-9]+-[a-f0-9]{8}$/);
});

test("DOCX parser rejects an archive without a Word document", () => {
  assert.throws(() => parseDocxBytes(zipSync({ "note.txt": strToU8("no") }), "resume.docx"), /readable Word document/);
});

test("DOCX parser translates invalid ZIP errors for users", () => {
  assert.throws(() => parseDocxBytes(strToU8("not a DOCX"), "renamed.pdf.docx"), /renamed\.pdf\.docx is not a readable DOCX file/);
});

test("DOCX processing rejects compressed files that expand beyond safe limits", () => {
  const oversizedDocument = zipSync({ "word/document.xml": new Uint8Array(2 * 1024 * 1024 + 1) });
  assert.throws(() => parseDocxBytes(oversizedDocument, "resume.docx"), /2 MB safety limit/);

  const oversizedArchive = zipSync({
    "word/document.xml": strToU8('<w:document><w:body><w:p><w:r><w:t>Section</w:t></w:r></w:p></w:body></w:document>'),
    "word/media/oversized.bin": new Uint8Array(25 * 1024 * 1024)
  });
  assert.throws(() => createTailoredDocx(oversizedArchive, "resume.docx", "Section", "Improved"), /25 MB safety limit/);
});

test("additional imports preserve existing resumes and replace matching variants", () => {
  const existing = [{ id: "business", label: "Business", professionalText: "Old" }];
  assert.deepEqual(mergeResumes(existing, [
    { id: "new-business", label: "Business", professionalText: "Updated", fileName: "Business.docx" },
    { id: "healthcare", label: "Healthcare", professionalText: "Health", fileName: "Healthcare.docx" }
  ]), [
    { id: "new-business", label: "Business", professionalText: "Updated", fileName: "Business.docx" },
    { id: "healthcare", label: "Healthcare", professionalText: "Health", fileName: "Healthcare.docx" }
  ]);
});

test("distinct files with colliding labels keep distinct identities", () => {
  const firstBytes = zipSync({ "word/document.xml": strToU8('<w:document><w:body><w:p><w:r><w:t>First history</w:t></w:r></w:p></w:body></w:document>') });
  const first = parseDocxBytes(firstBytes, "Process-Analyst.docx");
  const second = parseDocxBytes(zipSync({ "word/document.xml": strToU8('<w:document><w:body><w:p><w:r><w:t>Second history</w:t></w:r></w:p></w:body></w:document>') }), "Process_Analyst.docx");
  const renamedCopy = parseDocxBytes(firstBytes, "Process_Analyst.docx");
  assert.equal(first.label, second.label);
  assert.notEqual(first.id, second.id);
  assert.notEqual(first.id, renamedCopy.id);
  assert.equal(mergeResumes([], [first, second]).length, 2);
});

test("tailored DOCX replaces one exact section across Word runs and preserves other files", () => {
  const xml = '<w:document><w:body><w:p><w:r><w:t>Led executive </w:t></w:r><w:r><w:t>workshops.</w:t></w:r></w:p><w:p><w:r><w:t>Keep this line.</w:t></w:r></w:p></w:body></w:document>';
  const source = zipSync({ "word/document.xml": strToU8(xml), "word/styles.xml": strToU8("styles") });
  const tailored = createTailoredDocx(source, "Business Architect.docx", "Led executive workshops.", "Led executive workshops that aligned transformation priorities.");
  const archive = unzipSync(tailored);
  assert.equal(strFromU8(archive["word/styles.xml"]), "styles");
  assert.match(strFromU8(archive["word/document.xml"]), /aligned transformation priorities/);
  assert.equal(parseDocxBytes(tailored, "Tailored.docx").professionalText, "Led executive workshops that aligned transformation priorities.\nKeep this line.");
});

test("tailored DOCX refuses a missing or ambiguous original section", () => {
  const repeated = '<w:document><w:body><w:p><w:r><w:t>Same section</w:t></w:r></w:p><w:p><w:r><w:t>Same section</w:t></w:r></w:p></w:body></w:document>';
  assert.throws(() => replaceDocxSection(repeated, "Same section", "Improved"), /more than once/);
  assert.throws(() => replaceDocxSection(repeated, "Missing section", "Improved"), /not found/);
});

test("tailored DOCX does not spread a short bold run across the whole replacement", () => {
  const xml = '<w:document><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Led </w:t></w:r><w:r><w:t>workshops.</w:t></w:r></w:p></w:body></w:document>';
  const result = replaceDocxSection(xml, "Led workshops.", "Facilitated executive workshops.");
  assert.match(result, /<w:r><w:rPr><w:b\/><\/w:rPr><w:t><\/w:t><\/w:r><w:r><w:t>Facilitated executive workshops\.<\/w:t>/);
});

test("tailored resume filename is Windows-safe and bounded", () => {
  const fileName = tailoredResumeFileName("Avery Lane: Business Architect", "Example/Company", "Senior * Architect");
  assert.equal(fileName, "Avery_Lane_Business_Architect_Example_Company_Senior_Architect_Tailored.docx");
  assert.ok(fileName.length <= 145);
});
