# Команди для запуску прикладу. `make` без аргументів показує їх список.
NODE_MIN := 22

.DEFAULT_GOAL := help
.PHONY: help start demo test check-node check-env check-aws

help: ## Показати список команд
	@grep -E '^[a-z-]+:.*## ' Makefile | awk -F':.*## ' '{printf "  make %-8s %s\n", $$1, $$2}'

start: check-node check-env node_modules check-aws ## Запустити застосунок на http://localhost:3000
	npm run start:dev

demo: ## Надіслати приклади запитів у запущений застосунок
	node --env-file-if-exists=.env scripts/demo.mjs

test: node_modules ## Запустити тести (AWS не потрібен)
	npm test

check-node:
	@node -e 'if (parseInt(process.versions.node) < $(NODE_MIN)) { console.error("Потрібен Node.js $(NODE_MIN)+, а встановлено " + process.version); process.exit(1) }'

check-env: .env
	@grep -qE '^GUARDRAIL_ID=.+' .env || { echo "Вкажіть GUARDRAIL_ID і GUARDRAIL_VERSION свого guardrail у файлі .env (урок 6)"; exit 1; }
	@grep -qE '^KNOWLEDGE_BASE_ID=.+' .env || { echo "Вкажіть KNOWLEDGE_BASE_ID своєї Knowledge Base у файлі .env (урок 7)"; exit 1; }

check-aws:
	@node --env-file=.env scripts/check-aws.mjs

.env:
	cp .env.example .env
	@echo "Створено .env з .env.example"

node_modules: package.json
	npm install
	@touch node_modules
