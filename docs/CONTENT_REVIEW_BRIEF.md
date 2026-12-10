# Independent review of the new chapters (10 Dec)

You are a strict subject expert who did not write these topics. Review ONLY the topics listed in your
prompt, in `data/guides/<d>.json`. For each: is every statement, definition, theorem, proof step, number
and table correct and precisely worded? Does the example's code really demonstrate what the text claims
(the gate already proves the output matches; you judge meaning)? Is the quick check unambiguous with one
right answer and no arguably-correct distractor? Would a beginner following only this text be misled,
or hit an undefined term? Any company/product/university/exam name (not allowed)?

Fix what is wrong directly in the file with a script (keep topic shape, ids and order; if you change an
example's code, run it and update `output` exactly). Do not rewrite for taste. Then run
`python3 tools/verify_guides.py <d>` until PASS. Write `docs/audit/content-review-<name>.md`: every change
(topic id, field, short before → after, why) and debatable points you left. Touch no other file. Do not
commit. Final message: counts of factual fixes, check fixes, clarity fixes, and the three most important.
