.PHONY: verify test build artifact lessons e2e serve refresh all

verify:            ## data gates: curriculum DAG, question bank, lectures
	python3 tools/verify_dag.py
	python3 tools/verify_qbank.py data/qbank/*.json --expect 2000 --per-domain 250
	python3 tools/verify_qbank2.py     # held-out sectional bank data/qbank2/<island>.json, 100 per island
	python3 tools/verify_runs.py data/qbank/*.json
	python3 tools/build_mocks.py --check
	python3 tools/verify_art.py --complete
	python3 tools/verify_guides.py
	python3 tools/verify_guru.py
	python3 tools/verify_design.py
	python3 tools/verify_interview.py
	python3 tools/verify_aptitude.py   # data/aptitude/{quant,logical,verbal}.json (docs/TESTS_BRIEF.md section 2)
	python3 tools/verify_coding.py --require-tests
	python3 tools/verify_notes.py
	python3 tools/verify_algos.py --catalogue
	python3 tools/verify_lectures.py
	python3 tools/verify_reading.py
	python3 tools/verify_tests.py      # test papers (tools/make_tests.py); after the qbank2, aptitude and coding gates

test:              ## unit tests
	python3 tools/test_refresh.py
	node tools/test_sched.mjs
	node tools/test_sims.mjs
	python3 tools/test_papersql.py
	python3 tools/verify_snippets.py
	python3 tools/test_judge.py
	node --check server/tutor.mjs
	python3 tools/build.py >/dev/null && python3 tools/check_app.py dist

build:             ## website -> dist/
	python3 tools/build.py

artifact:          ## Claude artifact bundle -> dist-artifact/
	python3 tools/build.py --target artifact

lessons:           ## screenshot + audit every lesson step (needs playwright)
	python3 tools/check_lessons.py all

e2e: build         ## end-to-end browser loop on dist/ (needs playwright)
	python3 tools/e2e.py dist
	python3 tools/states.py dist
	python3 tools/check_play.py
	python3 tools/check_sims.py all

serve: build       ## local preview with the tutor endpoint at http://localhost:8787
	STATIC_DIR=dist node server/tutor.mjs

refresh:           ## pull the newest arXiv papers into data/papers.json
	python3 tools/refresh_papers.py

all: verify test build artifact lessons e2e
