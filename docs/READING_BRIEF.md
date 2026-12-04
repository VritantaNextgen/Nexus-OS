# Research brief: chapter-level open reading and free practice for NEXUS-CS skills

NEXUS-CS is a free learning platform for software and systems engineers. Every skill gets a
"Read & practise" list: the exact chapter or section of a FREE book or doc to read, and a FREE
place to practise. A learner taps a link and lands on the right chapter, not a book's home page.

## Rules (all must hold for every entry)
1. Free to read in full without paying. Prefer an open licence (Creative Commons, MIT, public
   domain, official free docs). A free login is acceptable only for practice sites; say so in "what".
2. HOW TO FIND AND VERIFY URLS (important: an earlier attempt failed by skipping this):
   - NEVER type a URL from memory into WebFetch. Such fetches need a human approval that will
     not come, and they fail.
   - For each book or site, first run WebSearch (mode "standard") with its title. Only WebFetch
     URLs that appeared in a WebSearch result or in a page you already fetched (for example a
     table of contents that links to its chapters).
   - Verified means: you fetched the page itself and its content matches the skill, OR you
     fetched the publisher's own table of contents and it lists that exact chapter URL (fine for
     chapter PDFs). Use the final address if it redirects. Never list a URL that is neither.
   - If WebFetch is refused for a URL, do not retry it and do not work around it (no mirrors,
     caches, curl, gh, git or other tools): choose another resource.
   - Work efficiently: one search per book, one fetch of its table of contents, then only the
     extra fetches you need.
3. Chapter-level: link the chapter/section/page that teaches this skill (e.g. a chapter PDF or a
   section page), not the book's home page, unless the book is a single page or single PDF.
4. Brand neutrality: never put a university, college, school or exam-board name in "title",
   "by", "part" or "what" text. Name authors or publishers instead. (A url on a university server
   is fine; e.g. a book whose authors host it there.) Do not use resources that ARE a named
   university course (e.g. a course numbered by a university).
5. Quality over count: for each skill give 1–3 "read" items (at least one book chapter where one
   exists) and 1–2 "practise" items. English. Stable, canonical hosts (author's or publisher's site,
   official docs, standards bodies, the project's own site).
6. Licence: in "licence" give the licence exactly as the source states it (e.g. "CC BY 4.0"),
   or "" if it is free to read but not openly licensed; set "access" to "open" (open licence) or
   "free" (free to read).

## Output
Write ONE JSON file at the path given in your task (create the folder if needed), exactly:
{
  "skills": {
    "<skill id>": {
      "read": [ {"title": "Book or doc title", "part": "Chapter/section name as shown on the page",
                 "by": "Authors or publisher", "url": "https://...", "access": "open|free",
                 "licence": "CC BY 4.0", "level": "start|deeper"} ],
      "practise": [ {"title": "Site or exercise name", "url": "https://...",
                     "what": "One line: what the learner does there (and if it needs a free login)"} ]
    }
  },
  "books": [ {"title": "...", "by": "...", "url": "home or table of contents url", "access": "open|free",
              "licence": "...", "why": "One line on why it is worth reading"} ],
  "notes": "Anything you could not verify and what you used instead."
}
Every skill id listed in your task must appear. Then reply with one line: the path and counts.
