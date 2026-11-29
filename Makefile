# Кожен приклад - окрема папка зі своїм Makefile. Цей файл лише передає команди туди:
#   make start        запустити останній приклад
#   make start M=01   запустити конкретний приклад
MODULES := $(sort $(wildcard [0-9][0-9]-*))
M ?= $(lastword $(MODULES))
DIR := $(firstword $(wildcard $(M) $(M)-*))

.DEFAULT_GOAL := help

help:
	@echo "Приклади: $(MODULES)"
	@echo "Команди прикладу $(DIR) (інший приклад: додайте M=01):"
	@$(MAKE) --no-print-directory -C $(DIR) help

# Не даємо make шукати правило для самого Makefile
Makefile: ;

%:
	@test -n "$(DIR)" || { echo "Приклад $(M) не знайдено. Є: $(MODULES)"; exit 1; }
	@$(MAKE) --no-print-directory -C $(DIR) $@
