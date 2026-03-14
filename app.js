/* Arabic Vocabulary Flash Card app logic */
(function () {
  "use strict";

  const WORDS_KEY = "arabicFlashcardWords";
  const CATEGORIES_KEY = "arabicFlashcardCategories";
  const LAST_VISIT_KEY = "arabicFlashcardLastVisit";
  const PRACTICE_SESSIONS_KEY = "arabicFlashcardPracticeSessions";
  const ACTIVE_TAB_KEY = "arabicFlashcardActiveTab";

  const UNCATEGORIZED = "Uncategorized";
  const CATEGORY_ADD_VALUE = "__add_new_category__";
  const DEFAULT_CATEGORIES = [UNCATEGORIZED];
  const STATE_VALUES = ["learning", "partial", "learned"];

  const INITIAL_WORDS = [
    { english: "Book", arabic: "كِتَابٌ", state: "learning", category: "Education" },
    { english: "Door", arabic: "بَابٌ", state: "learning", category: "Household" },
    { english: "Home", arabic: "بَيْتٌ", state: "learning", category: "Household" },
    { english: "Bed", arabic: "سَرِيرٌ", state: "learning", category: "Household" },
    { english: "Shirt", arabic: "قَمِيصٌ", state: "learning", category: "Clothing" },
    { english: "Chair", arabic: "كُرْسِيٌّ", state: "learning", category: "Household" },
    { english: "Masjid", arabic: "مَسْجِدٌ", state: "learning", category: "Religion" },
    { english: "Key", arabic: "مِفْتَاحٌ", state: "learning", category: "Household" },
    { english: "Oil", arabic: "زَيْتٌ", state: "learning", category: "Food" },
    { english: "Near", arabic: "قَرِيبٌ", state: "learning", category: "Adjective" }
  ];

  let words = [];
  let categories = [];
  let skippedImportRows = [];
  let sortState = { key: "english", dir: "asc" };
  let searchQuery = "";
  let currentPracticePool = [];
  let currentPracticeIndex = 0;
  let showingArabic = false;
  let flashcardTouchStartX = 0;
  let flashcardTouchStartY = 0;
  let flashcardMouseStartX = 0;
  let flashcardMouseStartY = 0;
  let isMouseTracking = false;
  let suppressNextClickFlip = false;
  let isStateTransitioning = false;
  let isFlipAnimating = false;
  let flipUnlockTimeout = null;
  let stateTransitionTimeout = null;
  let previousCardIndex = -1;
  const SWIPE_DURATION_MS = 640;
  const practiceHistory = [];
  let categorySortMode = "mastery";
  let practiceState = "idle";
  const PRACTICE_DEFAULT_COUNT = 5;
  let feederCurrentView = "form";

  const dom = {
    tabs: Array.from(document.querySelectorAll(".tab-btn")),
    panels: {
      feeder: document.getElementById("feeder-panel"),
      practice: document.getElementById("practice-panel"),
      progress: document.getElementById("progress-panel")
    },
    lastVisit: document.getElementById("last-visit"),
    form: document.getElementById("word-form"),
    feederFormView: document.getElementById("feeder-form-view"),
    feederDatabaseView: document.getElementById("feeder-database-view"),
    feederCategoriesView: document.getElementById("feeder-categories-view"),
    openDatabaseViewBtn: document.getElementById("open-database-view-btn"),
    backToFormViewBtn: document.getElementById("back-to-form-view-btn"),
    backToFeederBtn: document.getElementById("back-to-feeder-btn"),
    englishInput: document.getElementById("english-input"),
    arabicInput: document.getElementById("arabic-input"),
    englishError: document.getElementById("english-error"),
    arabicError: document.getElementById("arabic-error"),
    noteInput: document.getElementById("note-input"),
    stateInput: document.getElementById("state-input"),
    categoryInput: document.getElementById("category-input"),
    newCategoryInput: document.getElementById("new-category-input"),
    addCategoryBtn: document.getElementById("add-category-btn"),
    categoryList: document.getElementById("category-list"),
    statusMessage: document.getElementById("status-message"),
    importInput: document.getElementById("import-input"),
    exportBtn: document.getElementById("export-btn"),
    wordSearchInput: document.getElementById("word-search-input"),
    tableBody: document.getElementById("word-table-body"),
    sortButtons: Array.from(document.querySelectorAll(".sort-btn")),
    practiceCategoryFilter: document.getElementById("practice-category-filter"),
    practiceStateFilter: document.getElementById("practice-state-filter"),
    practiceCountMinus: document.getElementById("practice-count-minus"),
    practiceCountPlus: document.getElementById("practice-count-plus"),
    practiceWordCount: document.getElementById("practice-word-count"),
    practiceStartBtn: document.getElementById("practice-start-btn"),
    practiceConfigView: document.getElementById("practice-config-view"),
    practiceSessionView: document.getElementById("practice-session-view"),
    practiceBackBtn: document.getElementById("practice-back-btn"),
    flashcardCategory: document.getElementById("flashcard-category"),
    flashcardSideLabel: document.getElementById("flashcard-side-label"),
    flashcardText: document.getElementById("flashcard-text"),
    flashcardBackText: document.getElementById("flashcard-back-text"),
    flashcardNote: document.getElementById("flashcard-note"),
    practiceSessionCounter: document.getElementById("practice-session-counter"),
    flashcard: document.getElementById("flashcard"),
    practiceResetBtn: document.getElementById("practice-reset-btn"),
    stateButtons: Array.from(document.querySelectorAll(".state-btn")),
    summaryCards: document.getElementById("summary-cards"),
    consistencyMetric: document.getElementById("consistency-metric"),
    practiceAgainBtn: document.getElementById("practice-again-btn"),
    resetProgressBtn: document.getElementById("reset-progress-btn"),
    categorySortToggle: document.getElementById("category-sort-toggle"),
    categoryProgress: document.getElementById("category-progress"),
    modalOverlay: document.getElementById("modal-overlay"),
    modalTitle: document.getElementById("modal-title"),
    modalContent: document.getElementById("modal-content"),
    modalActions: document.getElementById("modal-actions"),
    // Auth elements
    authContainer: document.getElementById("auth-container"),
    appShell: document.querySelector(".app-shell")
  };

  // Initialize when DOM is ready
  document.addEventListener("DOMContentLoaded", init);

  function init() {
    // Directly show the app without authentication check
    try {
      showApp();
    } catch (e) {
      console.error('Error in init:', e);
    }
  }



  function showApp() {
    console.log('showApp called');
    if (dom.authContainer) {
      dom.authContainer.hidden = true;
      console.log('authContainer hidden');
    } else {
      console.log('authContainer not found');
    }
    if (dom.appShell) {
      dom.appShell.hidden = false;
      console.log('appShell shown');
    } else {
      console.log('appShell not found');
    }
    // Load app data after showing app
    loadData();
    setupLastVisit();
    bindEvents();
    renderAll();
    restoreActiveTab();
    console.log('showApp complete');
  }

  function togglePasswordVisibility(button) {
    const input = button.parentElement.querySelector("input");

    if (!input) return;

    input.type = input.type === "password" ? "text" : "password";
  }

  function loadData() {
    const storedWords = readJson(WORDS_KEY);
    if (!Array.isArray(storedWords) || storedWords.length === 0) {
      words = INITIAL_WORDS.map((word) => ({ ...word }));
    } else {
      words = storedWords.filter(isValidWord).map(sanitizeWord);
    }
    words = words.map((item) => sanitizeWord({ ...item, category: item.category || UNCATEGORIZED }));
    saveWords();

    const storedCategories = readJson(CATEGORIES_KEY);
    categories = mergeCategories(Array.isArray(storedCategories) ? storedCategories : []);
    saveCategories();
  }

  function setupLastVisit() {
    const previousVisitRaw = localStorage.getItem(LAST_VISIT_KEY);
    const previousVisit = Number(previousVisitRaw);
    const hasPreviousVisit = Boolean(previousVisitRaw) && !Number.isNaN(previousVisit) && previousVisit > 0;
    dom.lastVisit.textContent = hasPreviousVisit ? `Last visit: ${timeAgo(previousVisit)}.` : "Last visit: first time here.";
    localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));
    if (hasPreviousVisit) {
      setInterval(() => {
        dom.lastVisit.textContent = `Last visit: ${timeAgo(previousVisit)}.`;
      }, 30000);
    }
  }

  function bindEvents() {
    // Password toggle buttons
    document.querySelectorAll(".password-toggle").forEach((button) => {
      button.addEventListener("click", function () {
        togglePasswordVisibility(this);
      });
    });

    // App events
    dom.tabs.forEach((tab) => tab.addEventListener("click", () => activateTab(tab.dataset.tab)));
    dom.form.addEventListener("submit", onAddWord);
    dom.englishInput.addEventListener("input", clearEnglishFieldError);
    dom.arabicInput.addEventListener("input", clearArabicFieldError);
    dom.addCategoryBtn.addEventListener("click", onAddCategory);
    dom.openDatabaseViewBtn.addEventListener("click", () => showFeederView("database"));
    dom.backToFormViewBtn.addEventListener("click", () => showFeederView("form"));
    dom.backToFeederBtn.addEventListener("click", () => showFeederView("form", { pushState: false }));
    dom.categoryInput.addEventListener("change", onCategoryDropdownChange);
    dom.categoryList.addEventListener("click", onCategoryListAction);
    dom.importInput.addEventListener("change", onImportWords);
    dom.exportBtn.addEventListener("click", onExportWords);
    dom.tableBody.addEventListener("click", onWordTableAction);
    dom.wordSearchInput.addEventListener("input", onWordSearch);
    dom.sortButtons.forEach((button) => button.addEventListener("click", onSortClick));
    dom.practiceCategoryFilter.addEventListener("change", onPracticeConfigChange);
    dom.practiceStateFilter.addEventListener("change", onPracticeConfigChange);
    dom.practiceCountMinus.addEventListener("click", onPracticeCountMinus);
    dom.practiceCountPlus.addEventListener("click", onPracticeCountPlus);
    dom.practiceWordCount.addEventListener("input", onPracticeWordCountInput);
    dom.practiceStartBtn.addEventListener("click", onPracticeStartClick);
    dom.practiceBackBtn.addEventListener("click", onPracticeBackClick);
    dom.flashcard.addEventListener("click", onFlashcardClick);
    dom.flashcard.addEventListener("touchstart", onFlashcardTouchStart, { passive: true });
    dom.flashcard.addEventListener("touchend", onFlashcardTouchEnd, { passive: true });
    dom.flashcard.addEventListener("mousedown", onFlashcardMouseDown);
    dom.flashcard.addEventListener("mouseup", onFlashcardMouseUp);
    dom.flashcard.addEventListener("mouseleave", onFlashcardMouseLeave);
    dom.flashcard.addEventListener("transitionend", onFlashcardFlipTransitionEnd);
    dom.practiceResetBtn.addEventListener("click", onPracticeUndoClick);
    dom.practiceAgainBtn.addEventListener("click", onPracticeAgainClick);
    dom.resetProgressBtn.addEventListener("click", onResetProgressClick);
    dom.categorySortToggle.addEventListener("click", onCategorySortToggle);
    dom.summaryCards.addEventListener("click", onSummaryStateAction);
    dom.summaryCards.addEventListener("keydown", onSummaryStateAction);
    dom.categoryProgress.addEventListener("click", onCategoryProgressAction);
    dom.categoryProgress.addEventListener("keydown", onCategoryProgressAction);
    window.addEventListener("keydown", onGlobalPracticeKeyDown);
    window.addEventListener("popstate", onBrowserPopState);
    dom.stateButtons.forEach((btn) => btn.addEventListener("click", onStateMark));
  }

  function activateTab(tabName) {
    dom.tabs.forEach((tab) => {
      const active = tab.dataset.tab === tabName;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-current", active ? "page" : "false");
    });
    Object.entries(dom.panels).forEach(([name, panel]) => {
      const active = name === tabName;
      panel.classList.toggle("active", active);
      panel.hidden = !active;
    });
    localStorage.setItem(ACTIVE_TAB_KEY, tabName);
    if (tabName === "feeder") {
      showFeederView("form", { pushState: false });
    }
    if (tabName === "progress") {
      renderProgress();
    }
    if (tabName === "practice") {
      showPracticeConfigView();
    }
  }

  function restoreActiveTab() {
    const savedTab = localStorage.getItem(ACTIVE_TAB_KEY);
    if (savedTab && dom.panels[savedTab]) {
      activateTab(savedTab);
      if (savedTab === "practice") {
        clearPracticeSessionAwaitStart();
      }
      return;
    }
    activateTab("feeder");
  }

  function onAddWord(event) {
    event.preventDefault();
    const english = normalizeText(dom.englishInput.value);
    const arabic = normalizeText(dom.arabicInput.value);
    const note = normalizeText(dom.noteInput.value);
    const state = STATE_VALUES.includes(dom.stateInput.value) ? dom.stateInput.value : "learning";
    const categoryValue = dom.categoryInput.value;
    const category = categoryValue && categoryValue !== CATEGORY_ADD_VALUE ? categoryValue : UNCATEGORIZED;
    const englishValid = Boolean(english);
    const arabicValid = Boolean(arabic);
    if (!englishValid) {
      setInlineError(dom.englishInput, dom.englishError, "English word is required.");
    }
    if (!arabicValid) {
      setInlineError(dom.arabicInput, dom.arabicError, "Arabic word is required.");
    }
    if (!englishValid || !arabicValid) {
      return;
    }
    
    // Save to backend API instead of localStorage
    fetch('/api/words', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        english: english,
        arabic: arabic,
        state: state,
        category: category,
        note: note
      })
    })
    .then(response => {
      if (!response.ok) {
        return response.json().then(err => {
          throw new Error(err.error || err.message || 'Failed to save word');
        });
      }
      return response.json();
    })
    .then(data => {
      // After successful save, update local array with backend response
      words.push({
        english: data.meaning,
        arabic: data.arabic_word,
        state: data.status,
        category: category,
        note: note
      });
      categories = mergeCategories(categories.concat([category]));
      saveCategories();
      renderAll();
      dom.form.reset();
      dom.stateInput.value = "learning";
      dom.categoryInput.value = category;
      dom.noteInput.value = "";
      clearEnglishFieldError();
      clearArabicFieldError();
      setMessage(`Added "${english}" successfully.`, "success");
    })
    .catch(error => {
      console.error('Error saving word:', error);
      setMessage(error.message || 'Failed to save word. Please try again.', "error");
    });
  }

  function clearEnglishFieldError() {
    clearInlineError(dom.englishInput, dom.englishError);
  }

  function clearArabicFieldError() {
    clearInlineError(dom.arabicInput, dom.arabicError);
  }

  function onAddCategory() {
    const category = normalizeText(dom.newCategoryInput.value);
    if (!category) {
      setMessage("Enter a category name before adding.", "error");
      return;
    }
    if (findCategoryCaseInsensitive(category)) {
      showCategoryExistsWarning();
      return;
    }
    categories = mergeCategories(categories.concat([category]));
    saveCategories();
    renderCategoryOptions();
    renderCategoryList();
    renderPracticeFilters();
    dom.categoryInput.value = category;
    dom.newCategoryInput.value = "";
    setMessage(`Category "${category}" added.`, "success");
  }

  function onCategoryDropdownChange() {
    if (dom.categoryInput.value !== CATEGORY_ADD_VALUE) return;
    showCategoryManagerView();
    dom.newCategoryInput.focus();
    dom.newCategoryInput.scrollIntoView({ behavior: "smooth", block: "center" });
    dom.categoryInput.value = UNCATEGORIZED;
  }

  function showCategoryManagerView() {
    feederCurrentView = "form";
    dom.feederFormView.hidden = true;
    dom.feederDatabaseView.hidden = true;
    dom.feederCategoriesView.hidden = false;
  }

  function showFeederView(viewName, options) {
    const config = options || {};
    const nextView = viewName === "database" ? "database" : "form";
    feederCurrentView = nextView;
    dom.feederFormView.hidden = nextView !== "form";
    dom.feederDatabaseView.hidden = nextView !== "database";
    dom.feederCategoriesView.hidden = true;

    const feederActive = dom.panels.feeder && !dom.panels.feeder.hidden;
    if (config.pushState === false) {
      if (feederActive) {
        history.replaceState({ feederView: nextView }, "", window.location.href);
      }
      return;
    }
    if (!feederActive) return;
    const state = { feederView: nextView };
    history.pushState(state, "", window.location.href);
  }

  function onCategoryListAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const category = button.dataset.category;
    if (!category) return;
    if (category === UNCATEGORIZED) {
      if (button.dataset.action === "rename") {
        showProtectedCategoryWarning("rename");
      } else {
        showProtectedCategoryWarning("delete");
      }
      return;
    }
    if (button.dataset.action === "rename") {
      openCategoryRenameModal(category);
      return;
    }
    if (button.dataset.action === "delete") {
      openCategoryDeleteModal(category);
    }
  }

  function onImportWords(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const result = parseImportText(String(reader.result || ""));
      skippedImportRows = result.skipped;
      if (result.addedWords.length > 0) {
        words = words.concat(result.addedWords);
        saveWords();
        renderAll();
      }
      if (result.skipped.length > 0) {
        setImportSummary(result.addedWords.length, result.skipped.length);
      } else {
        setMessage(`Imported ${result.addedWords.length} words successfully.`, "success");
      }
      dom.importInput.value = "";
    };
    reader.onerror = function () {
      setMessage("Unable to read the selected file.", "error");
      dom.importInput.value = "";
    };
    reader.readAsText(file);
  }

  function onExportWords() {
    const lines = words.map((word) => `${word.english} - ${word.arabic}`);
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "arabic-vocabulary.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setMessage(`Exported ${words.length} words.`, "success");
  }

  function onWordSearch(event) {
    searchQuery = normalizeText(event.target.value).toLowerCase();
    renderWordTable();
  }

  function onPracticeCountMinus() {
    const availableCount = getPracticeFilteredWords().length;
    if (availableCount <= 0) {
      dom.practiceWordCount.value = "0";
      updatePracticeCountControls();
      return;
    }
    const current = getSanitizedPracticeCount();
    const next = availableCount < PRACTICE_DEFAULT_COUNT
      ? availableCount
      : Math.max(PRACTICE_DEFAULT_COUNT, current - 5);
    dom.practiceWordCount.value = String(next);
    onPracticeConfigChange();
  }

  function onPracticeCountPlus() {
    const availableCount = getPracticeFilteredWords().length;
    if (availableCount <= 0) {
      dom.practiceWordCount.value = "0";
      updatePracticeCountControls();
      return;
    }
    const current = getSanitizedPracticeCount();
    const next = Math.min(availableCount, current + 5);
    dom.practiceWordCount.value = String(next);
    onPracticeConfigChange();
  }

  function onPracticeWordCountInput() {
    const current = getSanitizedPracticeCount();
    dom.practiceWordCount.value = String(current);
    onPracticeConfigChange();
  }

  function onPracticeConfigChange() {
    renderPracticeFilters();
    clearPracticeSessionAwaitStart();
  }

  function onPracticeStartClick() {
    rebuildPracticePool();
    if (currentPracticePool.length === 0) {
      showPracticeConfigView();
      setMessage("No words found for selected filters.", "error");
      return;
    }
    showPracticeSessionView();
  }

  function onPracticeBackClick(event) {
    if (event) event.stopPropagation();
    showPracticeConfigView();
  }

  function clearPracticeSessionAwaitStart() {
    if (stateTransitionTimeout) {
      clearTimeout(stateTransitionTimeout);
      stateTransitionTimeout = null;
    }
    isStateTransitioning = false;
    practiceHistory.length = 0;
    currentPracticePool = [];
    currentPracticeIndex = 0;
    resetCardFlipState();
    showPracticeConfigView();
    updatePracticeCountControls();
    renderFlashcard();
  }

  function onFlashcardClick() {
    if (practiceState !== "active") return;
    if (isStateTransitioning) return;
    if (suppressNextClickFlip) {
      suppressNextClickFlip = false;
      return;
    }
    flipFlashcard();
  }

  function onGlobalPracticeKeyDown(event) {
    const practiceActive = dom.panels.practice && !dom.panels.practice.hidden;
    if (!practiceActive) return;
    if (practiceState !== "active") return;
    if (isStateTransitioning) return;

    const tag = (event.target && event.target.tagName ? event.target.tagName : "").toLowerCase();
    const isTypingTarget =
      tag === "input" ||
      tag === "textarea" ||
      tag === "select" ||
      (event.target && event.target.isContentEditable);
    if (isTypingTarget) return;

    if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      flipFlashcard();
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      applyPracticeState("learned");
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      applyPracticeState("learning");
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      applyPracticeState("partial");
    }
  }

  function onBrowserPopState(event) {
    const feederActive = dom.panels.feeder && !dom.panels.feeder.hidden;
    if (!feederActive) return;
    const state = event.state || {};
    if (state.feederView === "database" || state.feederView === "form") {
      showFeederView(state.feederView, { pushState: false });
      return;
    }
    if (feederCurrentView !== "form") {
      showFeederView("form", { pushState: false });
    }
  }

  function onFlashcardTouchStart(event) {
    if (practiceState !== "active") return;
    if (isStateTransitioning) return;
    const touch = event.changedTouches && event.changedTouches[0];
    if (!touch) return;
    flashcardTouchStartX = touch.clientX;
    flashcardTouchStartY = touch.clientY;
  }

  function onFlashcardTouchEnd(event) {
    if (practiceState !== "active") return;
    if (isStateTransitioning) return;
    const touch = event.changedTouches && event.changedTouches[0];
    if (!touch) return;
    const deltaX = touch.clientX - flashcardTouchStartX;
    const deltaY = touch.clientY - flashcardTouchStartY;
    if (Math.abs(deltaX) < 45 && Math.abs(deltaY) < 45) {
      suppressClickOnce();
      flipFlashcard();
      return;
    }

    if (Math.abs(deltaX) >= Math.abs(deltaY)) {
      suppressClickOnce();
      applyPracticeState(deltaX > 0 ? "learned" : "learning");
    } else if (deltaY < 0) {
      suppressClickOnce();
      applyPracticeState("partial");
    }
  }

  function suppressClickOnce() {
    suppressNextClickFlip = true;
    setTimeout(() => {
      suppressNextClickFlip = false;
    }, 0);
  }

  function onFlashcardMouseDown(event) {
    if (practiceState !== "active") return;
    if (isStateTransitioning) return;
    isMouseTracking = true;
    flashcardMouseStartX = event.clientX;
    flashcardMouseStartY = event.clientY;
  }

  function onFlashcardMouseUp(event) {
    if (practiceState !== "active") return;
    if (!isMouseTracking || isStateTransitioning) return;
    isMouseTracking = false;
    const deltaX = event.clientX - flashcardMouseStartX;
    const deltaY = event.clientY - flashcardMouseStartY;
    if (Math.abs(deltaX) < 45 && Math.abs(deltaY) < 45) return;

    suppressClickOnce();
    if (Math.abs(deltaX) >= Math.abs(deltaY)) {
      applyPracticeState(deltaX > 0 ? "learned" : "learning");
    } else if (deltaY < 0) {
      applyPracticeState("partial");
    }
  }

  function onFlashcardMouseLeave() {
    isMouseTracking = false;
  }

  function onPracticeUndoClick(event) {
    event.stopPropagation();
    if (isStateTransitioning) return;
    if (practiceHistory.length === 0) {
      setMessage("Nothing to undo in this session.", "error");
      return;
    }

    const last = practiceHistory.pop();
    if (typeof last.wordIndex !== "number" || last.wordIndex < 0 || last.wordIndex >= words.length) return;

    words[last.wordIndex].state = last.previousState;
    saveWords();
    renderWordTable();
    renderProgress();
    currentPracticeIndex = Math.max(0, last.sessionIndex);
    resetCardFlipState();
    renderFlashcard();
    setMessage(`Undid "${last.english}" state change.`, "success");
  }

  function onPracticeAgainClick() {
    activateTab("practice");
    showPracticeConfigView();
    clearPracticeSessionAwaitStart();
  }

  function onResetProgressClick() {
    const confirmed = window.confirm("Reset progress for all words to Learning?");
    if (!confirmed) return;
    words = words.map((word) => ({ ...word, state: "learning" }));
    localStorage.setItem(PRACTICE_SESSIONS_KEY, "0");
    saveWords();
    renderAll();
    setMessage("Progress reset successfully.", "success");
  }

  function onCategorySortToggle() {
    categorySortMode = categorySortMode === "mastery" ? "alpha" : "mastery";
    dom.categorySortToggle.textContent = categorySortMode === "mastery" ? "Sort: Mastery %" : "Sort: A-Z";
    renderProgress();
  }

  function onSummaryStateAction(event) {
    const triggerByKeyboard = event.type === "keydown";
    if (triggerByKeyboard && event.key !== "Enter" && event.key !== " ") return;
    const target = event.target.closest("[data-state-action]");
    if (!target) return;
    if (triggerByKeyboard) event.preventDefault();
    const state = target.dataset.stateAction;
    if (!state) return;
    activateTab("practice");
    dom.practiceCategoryFilter.value = "__all__";
    renderPracticeFilters();
    dom.practiceStateFilter.value = state;
    updatePracticeCountControls();
    dom.practiceWordCount.value = String(Math.min(PRACTICE_DEFAULT_COUNT, getPracticeFilteredWords().length || PRACTICE_DEFAULT_COUNT));
    showPracticeConfigView();
    clearPracticeSessionAwaitStart();
    setMessage(`Practice ready for ${state}. Click Start.`, "success");
  }

  function onCategoryProgressAction(event) {
    const triggerByKeyboard = event.type === "keydown";
    if (triggerByKeyboard && event.key !== "Enter" && event.key !== " ") return;
    const row = event.target.closest("[data-category]");
    if (!row) return;
    if (triggerByKeyboard) event.preventDefault();
    const category = row.dataset.category;
    if (!category) return;
    startPracticeForCategory(category);
  }

  function onSortClick(event) {
    const key = event.currentTarget.dataset.sortKey;
    if (!key) return;
    if (sortState.key === key) {
      sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
    } else {
      sortState = { key, dir: "asc" };
    }
    renderWordTable();
    renderSortIndicators();
  }

  function onWordTableAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const index = Number(button.dataset.index);
    if (!Number.isInteger(index) || index < 0 || index >= words.length) return;
    if (button.dataset.action === "edit") {
      openWordEditModal(index);
      return;
    }
    if (button.dataset.action === "delete") {
      openWordDeleteModal(index);
    }
  }

  function onStateMark(event) {
    if (practiceState !== "active") return;
    const newState = event.currentTarget.dataset.state;
    if (!newState) return;
    applyPracticeState(newState);
  }

  function applyPracticeState(newState) {
    if (currentPracticePool.length === 0) return;
    if (currentPracticeIndex >= currentPracticePool.length) return;
    if (isStateTransitioning) return;
    const current = currentPracticePool[currentPracticeIndex];
    const wordIndex = words.findIndex((item) => item.english.toLowerCase() === current.english.toLowerCase());
    if (wordIndex === -1) return;
    const previousState = words[wordIndex].state;
    practiceHistory.push({
      english: current.english,
      wordIndex,
      previousState,
      nextState: newState,
      sessionIndex: currentPracticeIndex
    });
    words[wordIndex].state = newState;
    saveWords();
    renderWordTable();
    renderProgress();
    setMessage(`Marked "${current.english}" as ${newState}.`, "success");
    // FIX P1F01B01: Reset flip state BEFORE animation starts to prevent Arabic flash
    resetCardFlipState();
    runStateTransition(newState, () => {
      currentPracticeIndex += 1;
      if (currentPracticeIndex >= currentPracticePool.length) {
        incrementPracticeSessions();
        activateTab("progress");
        return;
      }
      renderFlashcard();
    });
  }

  function runStateTransition(state, done) {
    isStateTransitioning = true;
    const className = state === "learned" ? "swipe-learned" : state === "partial" ? "swipe-partial" : "swipe-learning";
    dom.flashcard.classList.add(className);
    if (stateTransitionTimeout) {
      clearTimeout(stateTransitionTimeout);
    }
    stateTransitionTimeout = setTimeout(() => {
      dom.flashcard.style.transition = "none";
      dom.flashcard.classList.remove("swipe-learning", "swipe-partial", "swipe-learned");
      dom.flashcard.offsetHeight;
      dom.flashcard.style.transition = "";
      isStateTransitioning = false;
      stateTransitionTimeout = null;
      done();
    }, SWIPE_DURATION_MS);
  }

  function renderAll() {
    renderCategoryOptions();
    renderCategoryList();
    renderSortIndicators();
    renderWordTable();
    renderPracticeFilters();
    clearPracticeSessionAwaitStart();
    renderProgress();
  }

  function renderCategoryOptions() {
    const currentValue = dom.categoryInput.value;
    dom.categoryInput.innerHTML = "";
    categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      dom.categoryInput.appendChild(option);
    });
    const addOption = document.createElement("option");
    addOption.value = CATEGORY_ADD_VALUE;
    addOption.textContent = "+ Add New Category";
    dom.categoryInput.appendChild(addOption);
    dom.categoryInput.value = categories.includes(currentValue) ? currentValue : UNCATEGORIZED;
  }

  function renderCategoryList() {
    dom.categoryList.innerHTML = "";
    categories.forEach((category) => {
      const item = document.createElement("li");
      item.className = "category-item";
      item.innerHTML = `
        <strong>${escapeHtml(category)}</strong>
        <div class="category-actions">
          <button type="button" class="icon-btn edit-icon" data-action="rename" data-category="${escapeHtml(category)}" aria-label="Rename ${escapeHtml(category)}">${getEditIconSvg()}</button>
          <button type="button" class="icon-btn delete-icon" data-action="delete" data-category="${escapeHtml(category)}" aria-label="Delete ${escapeHtml(category)}">${getDeleteIconSvg()}</button>
        </div>
      `;
      dom.categoryList.appendChild(item);
    });
  }

  function renderWordTable() {
    dom.tableBody.innerHTML = "";
    const rows = getFilteredSortedRows();
    if (rows.length === 0) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 5;
      cell.textContent = words.length === 0 ? "No words available." : "No words match your search.";
      row.appendChild(cell);
      dom.tableBody.appendChild(row);
      return;
    }
    rows.forEach((entry) => {
      const note = normalizeText(entry.word.note);
      const stateClass = entry.word.state === "learned" ? "state-learned-text" : entry.word.state === "partial" ? "state-partial-text" : "state-learning-text";

      const mainRow = document.createElement("tr");
      mainRow.className = "word-main-row";
      mainRow.innerHTML = `
        <td class="word-english-cell"><span class="word-text">${escapeHtml(entry.word.english)}</span></td>
        <td class="word-merged-cell word-arabic-cell" dir="rtl" rowspan="2">${escapeHtml(entry.word.arabic)}</td>
        <td class="word-merged-cell" rowspan="2"><span class="${stateClass}">${escapeHtml(capitalize(entry.word.state))}</span></td>
        <td class="word-merged-cell" rowspan="2">${escapeHtml(entry.word.category)}</td>
        <td class="word-merged-cell" rowspan="2">
          <div class="word-actions">
            <button type="button" class="icon-btn edit-icon" data-action="edit" data-index="${entry.index}" aria-label="Edit ${escapeHtml(entry.word.english)}">${getEditIconSvg()}</button>
            <button type="button" class="icon-btn delete-icon" data-action="delete" data-index="${entry.index}" aria-label="Delete ${escapeHtml(entry.word.english)}">${getDeleteIconSvg()}</button>
          </div>
        </td>
      `;

      const noteRow = document.createElement("tr");
      noteRow.className = "word-note-row";
      noteRow.innerHTML = `
        <td class="word-english-cell word-note-cell">${note ? `<span class="word-note">${escapeHtml(note)}</span>` : ""}</td>
      `;

      dom.tableBody.appendChild(mainRow);
      dom.tableBody.appendChild(noteRow);
    });
  }

  function renderSortIndicators() {
    dom.sortButtons.forEach((button) => {
      const indicator = button.querySelector(".sort-indicator");
      if (!indicator) return;
      const key = button.dataset.sortKey;
      indicator.textContent = key === sortState.key ? (sortState.dir === "asc" ? "↑" : "↓") : "";
    });
  }

  function getFilteredSortedRows() {
    const filtered = words
      .map((word, index) => ({ word, index }))
      .filter((entry) => {
        if (!searchQuery) return true;
        const searchable = `${entry.word.english} ${entry.word.arabic} ${entry.word.state} ${entry.word.category} ${entry.word.note || ""}`.toLowerCase();
        return searchable.includes(searchQuery);
      });
    const direction = sortState.dir === "asc" ? 1 : -1;
    filtered.sort((a, b) => compareByKey(a.word, b.word, sortState.key) * direction);
    return filtered;
  }

  function compareByKey(a, b, key) {
    const left = normalizeText(a[key] || "").toLowerCase();
    const right = normalizeText(b[key] || "").toLowerCase();
    return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
  }

  function renderPracticeFilters() {
    const previousCategory = dom.practiceCategoryFilter.value || "__all__";
    const previousState = dom.practiceStateFilter.value || "__all__";

    const categoriesWithWords = Array.from(new Set(words.map((word) => word.category).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    const validCategory = previousCategory === "__all__" || categoriesWithWords.includes(previousCategory);
    const selectedCategory = validCategory ? previousCategory : "__all__";
    const wordsByCategory = selectedCategory !== "__all__"
      ? words.filter((word) => word.category === selectedCategory)
      : words.slice();
    const statesWithWords = Array.from(new Set(wordsByCategory.map((word) => word.state)));

    dom.practiceCategoryFilter.innerHTML = "";
    dom.practiceStateFilter.innerHTML = "";

    const allCategoryOption = document.createElement("option");
    allCategoryOption.value = "__all__";
    allCategoryOption.textContent = "All Categories";
    dom.practiceCategoryFilter.appendChild(allCategoryOption);

    categoriesWithWords.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      dom.practiceCategoryFilter.appendChild(option);
    });

    dom.practiceCategoryFilter.value = selectedCategory;

    const allStateOption = document.createElement("option");
    allStateOption.value = "__all__";
    allStateOption.textContent = "All States";
    dom.practiceStateFilter.appendChild(allStateOption);

    STATE_VALUES.forEach((state) => {
      if (!statesWithWords.includes(state)) return;
      const option = document.createElement("option");
      option.value = state;
      option.textContent = capitalize(state);
      dom.practiceStateFilter.appendChild(option);
    });

    const validState = previousState === "__all__" || statesWithWords.includes(previousState);
    dom.practiceStateFilter.value = validState ? previousState : "__all__";
    updatePracticeCountControls();
  }

  function rebuildPracticePool() {
    const shuffledWords = shuffleArray(getPracticeFilteredWords());
    const requestedCount = getRequestedPracticeCount(shuffledWords.length);
    currentPracticePool = shuffledWords.slice(0, requestedCount);
    practiceHistory.length = 0;
    currentPracticeIndex = 0;
    resetCardFlipState();
    renderFlashcard();
  }

  function getPracticeFilteredWords() {
    const selectedCategory = dom.practiceCategoryFilter.value;
    const selectedState = dom.practiceStateFilter.value;
    let filteredWords = words.slice();
    if (selectedCategory && selectedCategory !== "__all__") {
      filteredWords = filteredWords.filter((item) => item.category === selectedCategory);
    }
    if (selectedState && selectedState !== "__all__") {
      filteredWords = filteredWords.filter((item) => item.state === selectedState);
    }
    return filteredWords;
  }

  function updatePracticeCountControls() {
    const availableCount = getPracticeFilteredWords().length;
    let nextCount = getSanitizedPracticeCount();
    if (availableCount === 0) {
      nextCount = 0;
    } else if (nextCount <= 0) {
      nextCount = Math.min(PRACTICE_DEFAULT_COUNT, availableCount);
    } else {
      nextCount = Math.min(nextCount, availableCount);
    }
    dom.practiceWordCount.value = String(nextCount);
    dom.practiceCountPlus.disabled = availableCount === 0 || nextCount >= availableCount;
    dom.practiceCountMinus.disabled = availableCount === 0 || nextCount <= Math.min(PRACTICE_DEFAULT_COUNT, availableCount);
  }

  function showPracticeConfigView() {
    practiceState = "idle";
    dom.practiceConfigView.hidden = false;
    dom.practiceSessionView.hidden = true;
  }

  function showPracticeSessionView() {
    practiceState = "active";
    dom.practiceConfigView.hidden = true;
    dom.practiceSessionView.hidden = false;
  }

  function flipFlashcard() {
    if (currentPracticePool.length === 0) return;
    if (currentPracticeIndex >= currentPracticePool.length) return;
    if (isFlipAnimating) return;
    isFlipAnimating = true;
    if (flipUnlockTimeout) {
      clearTimeout(flipUnlockTimeout);
    }
    flipUnlockTimeout = setTimeout(() => {
      isFlipAnimating = false;
      flipUnlockTimeout = null;
    }, 700);
    showingArabic = !showingArabic;
    renderFlashcard();
  }

  function onFlashcardFlipTransitionEnd(event) {
    if (!event || event.propertyName !== "transform") return;
    isFlipAnimating = false;
    if (flipUnlockTimeout) {
      clearTimeout(flipUnlockTimeout);
      flipUnlockTimeout = null;
    }
  }

  function resetCardFlipState() {
    showingArabic = false;
    isFlipAnimating = false;
    if (flipUnlockTimeout) {
      clearTimeout(flipUnlockTimeout);
      flipUnlockTimeout = null;
    }
    if (!dom.flashcard) return;
    dom.flashcard.style.transition = "none";
    dom.flashcard.classList.remove("flipped");
    dom.flashcard.offsetHeight;
    dom.flashcard.style.transition = "";
  }

  function renderFlashcard() {
    // FIX: Only reset flip state when moving to a NEW card (not when user flips)
    // This prevents Arabic text from flashing when transitioning to the next card
    // while preserving the flip functionality when user clicks to flip
    const isNewCard = currentPracticeIndex !== previousCardIndex;
    if (isNewCard && showingArabic) {
      showingArabic = false;
      // Temporarily disable transitions to prevent flip animation during card change
      dom.flashcard.style.transition = "none";
      dom.flashcard.classList.remove("flipped");
      dom.flashcard.offsetHeight; // Force reflow
      dom.flashcard.style.transition = ""; // Re-enable transitions for future interactions
    } else {
      dom.flashcard.classList.remove("flipped");
    }
    
    // Update previous card index
    previousCardIndex = currentPracticeIndex;
    
    // Also remove any swipe animation classes that might be present
    dom.flashcard.classList.remove("swipe-learning", "swipe-partial", "swipe-learned");
    dom.flashcard.classList.remove("state-learning", "state-partial", "state-learned");
    dom.flashcard.classList.toggle("flipped", showingArabic);
    dom.flashcardCategory.hidden = true;
    dom.flashcardSideLabel.hidden = true;
    if (currentPracticePool.length === 0) {
      dom.flashcard.classList.remove("flipped");
      dom.flashcardText.textContent = "Select filters and click Start.";
      dom.flashcardBackText.textContent = "Select filters and click Start.";
      dom.flashcardNote.textContent = "";
      dom.flashcardNote.hidden = true;
      dom.flashcardText.removeAttribute("dir");
      dom.practiceSessionCounter.textContent = "Word 0/0";
      return;
    }
    if (currentPracticeIndex >= currentPracticePool.length) {
      dom.flashcard.classList.remove("flipped");
      dom.flashcardText.textContent = "Completed";
      dom.flashcardBackText.textContent = "Completed";
      dom.flashcardNote.textContent = "";
      dom.flashcardNote.hidden = true;
      dom.flashcardText.removeAttribute("dir");
      dom.practiceSessionCounter.textContent = `Word ${currentPracticePool.length}/${currentPracticePool.length}`;
      return;
    }
    const card = currentPracticePool[currentPracticeIndex];
    dom.flashcard.classList.add(`state-${card.state}`);
    dom.flashcardText.textContent = card.english;
    dom.flashcardBackText.textContent = card.arabic;
    if (showingArabic) {
      dom.flashcardNote.textContent = "";
      dom.flashcardNote.hidden = true;
    } else {
      dom.flashcardText.removeAttribute("dir");
      const noteText = normalizeText(card.note);
      dom.flashcardNote.textContent = noteText;
      dom.flashcardNote.hidden = !noteText;
    }
    dom.practiceSessionCounter.textContent = `Word ${currentPracticeIndex + 1}/${currentPracticePool.length}`;
  }

  function renderProgress() {
    const total = words.length;
    const learning = words.filter((item) => item.state === "learning").length;
    const partial = words.filter((item) => item.state === "partial").length;
    const learned = words.filter((item) => item.state === "learned").length;
    const mastery = total === 0 ? 0 : Math.round((learned / total) * 100);
    const practiceSessions = Number.parseInt(localStorage.getItem(PRACTICE_SESSIONS_KEY) || "0", 10) || 0;
    dom.categorySortToggle.textContent = categorySortMode === "mastery" ? "Sort: Mastery %" : "Sort: A-Z";
    dom.summaryCards.innerHTML = `
      <article class="summary-card"><p><strong>Total Words</strong></p><p class="summary-value">${total}</p></article>
      <button type="button" class="summary-card learning-tint summary-action-card" data-state-action="learning"><p><strong>Learning</strong></p><p class="summary-value">${learning}</p></button>
      <button type="button" class="summary-card partial-tint summary-action-card" data-state-action="partial"><p><strong>Partial</strong></p><p class="summary-value">${partial}</p></button>
      <button type="button" class="summary-card learned-tint summary-action-card" data-state-action="learned"><p><strong>Learned</strong></p><p class="summary-value">${learned}</p></button>
      <article class="summary-card mastery-tint">
        <p><strong>Mastery</strong></p>
        <div class="summary-mastery">
          <p class="summary-value">${mastery}%</p>
          <div id="mastery-donut" class="mastery-donut" style="--pct: 0"></div>
        </div>
      </article>
    `;
    dom.consistencyMetric.textContent = `🔥 Practice Sessions: ${practiceSessions}`;
    dom.categoryProgress.innerHTML = "";
    const categoryStats = new Map();
    words.forEach((word) => {
      if (!categoryStats.has(word.category)) {
        categoryStats.set(word.category, { total: 0, learning: 0, partial: 0, learned: 0 });
      }
      const stat = categoryStats.get(word.category);
      stat.total += 1;
      stat[word.state] += 1;
    });

    if (categoryStats.size === 0) {
      animateProgressVisuals(mastery);
      dom.categoryProgress.textContent = "No category data yet.";
      return;
    }

    const sortedCategories = Array.from(categoryStats.entries()).sort((a, b) => {
      if (categorySortMode === "alpha") return a[0].localeCompare(b[0]);
      const masteryA = a[1].total === 0 ? 0 : a[1].learned / a[1].total;
      const masteryB = b[1].total === 0 ? 0 : b[1].learned / b[1].total;
      if (masteryB !== masteryA) return masteryB - masteryA;
      return a[0].localeCompare(b[0]);
    });

    sortedCategories.forEach(([label, stat]) => {
      dom.categoryProgress.appendChild(buildCategoryStackedRow(label, stat));
    });

    animateProgressVisuals(mastery);
  }

  function buildBarRow(label, value, total, fillClass) {
    const percentage = total === 0 ? 0 : Math.round((value / total) * 100);
    const row = document.createElement("div");
    row.className = "bar-row";
    row.innerHTML = `
      <span>${escapeHtml(label)} - ${value} (${percentage}%)</span>
      <div class="bar-track"><div class="bar-fill ${fillClass || "neutral-fill"}" data-target-width="${percentage}"></div></div>
      <strong>${percentage}%</strong>
    `;
    return row;
  }

  function animateProgressVisuals(mastery) {
    const fills = Array.from(document.querySelectorAll(".bar-fill[data-target-width]"));
    fills.forEach((fill) => {
      fill.style.width = "0%";
    });
    const donut = document.getElementById("mastery-donut");
    if (donut) {
      donut.style.setProperty("--pct", "0");
    }

    requestAnimationFrame(() => {
      fills.forEach((fill) => {
        const target = fill.dataset.targetWidth || "0";
        fill.style.width = `${target}%`;
      });
      if (donut) {
        donut.style.setProperty("--pct", String(mastery));
      }
    });
  }

  function buildCategoryStackedRow(label, stat) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "bar-row category-row-stacked category-action-row";
    row.dataset.category = label;
    row.setAttribute("aria-label", `Practice category ${label}`);

    const categoryMastery = stat.total === 0 ? 0 : Math.round((stat.learned / stat.total) * 100);
    const learningPct = stat.total === 0 ? 0 : (stat.learning / stat.total) * 100;
    const partialPct = stat.total === 0 ? 0 : (stat.partial / stat.total) * 100;
    const learnedPct = stat.total === 0 ? 0 : (stat.learned / stat.total) * 100;

    row.innerHTML = `
      <span>${escapeHtml(label)}</span>
      <div class="bar-track stacked-track">
        <div class="stack-segment learning-segment" style="width:${learningPct}%"></div>
        <div class="stack-segment partial-segment" style="width:${partialPct}%"></div>
        <div class="stack-segment learned-segment" style="width:${learnedPct}%"></div>
      </div>
      <strong>${categoryMastery}%</strong>
    `;
    return row;
  }

  function incrementPracticeSessions() {
    const current = Number.parseInt(localStorage.getItem(PRACTICE_SESSIONS_KEY) || "0", 10) || 0;
    localStorage.setItem(PRACTICE_SESSIONS_KEY, String(current + 1));
  }

  function startPracticeForCategory(category) {
    activateTab("practice");
    const categoriesWithWords = Array.from(new Set(words.map((word) => word.category)));
    if (categoriesWithWords.includes(category)) {
      dom.practiceCategoryFilter.value = category;
    } else {
      dom.practiceCategoryFilter.value = "__all__";
    }
    renderPracticeFilters();
    if (categoriesWithWords.includes(category)) {
      dom.practiceCategoryFilter.value = category;
    }
    dom.practiceStateFilter.value = "__all__";
    updatePracticeCountControls();
    showPracticeConfigView();
    clearPracticeSessionAwaitStart();
    setMessage(`Practice ready for "${category}". Click Start.`, "success");
  }

  function openCategoryRenameModal(category) {
    if (category === UNCATEGORIZED) {
      showProtectedCategoryWarning("rename");
      return;
    }
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <label>
        New Category Name
        <input id="rename-category-input" type="text" value="${escapeHtml(category)}" />
      </label>
    `;
    openModal({
      title: `Rename Category: ${category}`,
      contentNode: wrapper,
      actions: [
        { label: "Cancel", className: "ghost-btn", onClick: closeModal },
        {
          label: "Save",
          className: "",
          onClick: () => {
            const input = document.getElementById("rename-category-input");
            const newName = normalizeText(input ? input.value : "");
            if (!newName) {
              setMessage("Category name cannot be empty.", "error");
              return;
            }
            if (category.toLowerCase() !== newName.toLowerCase() && findCategoryCaseInsensitive(newName)) {
              showCategoryExistsWarning();
              return;
            }
            words = words.map((word) => word.category.toLowerCase() === category.toLowerCase() ? { ...word, category: newName } : word);
            categories = categories.filter((item) => item.toLowerCase() !== category.toLowerCase()).concat([newName]);
            categories = mergeCategories(categories);
            saveWords();
            saveCategories();
            closeModal();
            renderAll();
            setMessage(`Category renamed to "${newName}".`, "success");
          }
        }
      ]
    });
  }

  function openCategoryDeleteModal(category) {
    if (category === UNCATEGORIZED) {
      showProtectedCategoryWarning("delete");
      return;
    }
    const text = document.createElement("p");
    text.textContent = "Are you sure? All words in this category will be moved to 'Uncategorized'.";
    openModal({
      title: `Delete Category: ${category}`,
      contentNode: text,
      actions: [
        { label: "No", className: "ghost-btn", onClick: closeModal },
        {
          label: "Yes",
          className: "danger-btn",
          onClick: () => {
            words = words.map((word) => word.category.toLowerCase() === category.toLowerCase() ? { ...word, category: UNCATEGORIZED } : word);
            categories = categories.filter((item) => item.toLowerCase() !== category.toLowerCase());
            categories = mergeCategories(categories);
            saveWords();
            saveCategories();
            closeModal();
            renderAll();
            setMessage(`Category "${category}" deleted and words moved to "${UNCATEGORIZED}".`, "success");
          }
        }
      ]
    });
  }

  function openWordDeleteModal(index) {
    const item = words[index];
    if (!item) return;
    const text = document.createElement("p");
    text.textContent = `Are you sure you want to delete '${item.english}'?`;
    openModal({
      title: "Confirm Delete",
      contentNode: text,
      actions: [
        { label: "No", className: "ghost-btn", onClick: closeModal },
        {
          label: "Yes",
          className: "danger-btn",
          onClick: () => {
            const removed = words[index];
            words.splice(index, 1);
            saveWords();
            closeModal();
            renderAll();
            setMessage(`Deleted "${removed.english}".`, "success");
          }
        }
      ]
    });
  }

  function openWordEditModal(index) {
    const current = words[index];
    if (!current) return;
    openWordFormModal({
      title: `Edit "${current.english}"`,
      initialWord: current,
      saveLabel: "Save",
      onSave: (nextWord) => {
        words[index] = nextWord;
        categories = mergeCategories(categories.concat([nextWord.category]));
        saveWords();
        saveCategories();
        renderAll();
        setMessage(`Updated "${nextWord.english}".`, "success");
        return true;
      }
    });
  }

  function openSkippedWordsModal() {
    const wrapper = document.createElement("div");
    if (skippedImportRows.length === 0) {
      wrapper.innerHTML = "<p class='muted'>No skipped words to show.</p>";
    } else {
      const list = document.createElement("ul");
      list.className = "skipped-list";
      skippedImportRows.forEach((entry, idx) => {
        const item = document.createElement("li");
        item.className = "skipped-item";
        item.innerHTML = `
          <div>
            <div><strong>${escapeHtml(entry.english || "(missing)")}</strong> - <span dir="rtl">${escapeHtml(entry.arabic || "(missing)")}</span></div>
            <div class="muted">${escapeHtml(entry.reason)}</div>
          </div>
          <button type="button" class="icon-btn edit-icon" data-skipped-index="${idx}" aria-label="Edit skipped word">âœï¸</button>
        `;
        list.appendChild(item);
      });
      wrapper.appendChild(list);
    }
    openModal({
      title: "Skipped Imported Words",
      contentNode: wrapper,
      actions: [{ label: "Close", className: "ghost-btn", onClick: closeModal }]
    });
    wrapper.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-skipped-index]");
      if (!button) return;
      const index = Number(button.dataset.skippedIndex);
      const entry = skippedImportRows[index];
      if (!entry) return;
      closeModal();
      openWordFormModal({
        title: "Edit and Add Skipped Word",
        initialWord: { english: entry.english || "", arabic: entry.arabic || "", state: "learning", category: UNCATEGORIZED },
        saveLabel: "Add Word",
        onSave: (nextWord) => {
          words.push(nextWord);
          categories = mergeCategories(categories.concat([nextWord.category]));
          skippedImportRows.splice(index, 1);
          saveWords();
          saveCategories();
          renderAll();
          setMessage(`Added corrected word "${nextWord.english}".`, "success");
          return true;
        }
      });
    });
  }

  function openWordFormModal(options) {
    const wrapper = document.createElement("div");
    const categoryOptions = categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join("");
    wrapper.innerHTML = `
      <form id="word-modal-form">
        <div class="field-grid">
          <label>English<input id="modal-english-input" type="text" value="${escapeHtml(options.initialWord.english)}" /></label>
          <label>Arabic<input id="modal-arabic-input" type="text" dir="rtl" value="${escapeHtml(options.initialWord.arabic)}" /></label>
          <label>Note (Optional)<input id="modal-note-input" type="text" value="${escapeHtml(options.initialWord.note || "")}" /></label>
          <label>
            State
            <select id="modal-state-input">
              <option value="learning">Learning</option>
              <option value="partial">Partial</option>
              <option value="learned">Learned</option>
            </select>
          </label>
          <label>
            Category
            <div class="inline-input-action">
              <select id="modal-category-input">${categoryOptions}</select>
              <button id="modal-add-category-btn" class="icon-btn edit-icon" type="button" aria-label="Add category">${getAddIconSvg()}</button>
            </div>
          </label>
        </div>
      </form>
    `;
    openModal({
      title: options.title,
      contentNode: wrapper,
      actions: [
        { label: "Cancel", className: "ghost-btn", onClick: closeModal },
        {
          label: options.saveLabel,
          className: "",
          onClick: () => {
            const englishInput = document.getElementById("modal-english-input");
            const arabicInput = document.getElementById("modal-arabic-input");
            const noteInput = document.getElementById("modal-note-input");
            const stateInput = document.getElementById("modal-state-input");
            const categoryInput = document.getElementById("modal-category-input");
            const nextWord = {
              english: normalizeText(englishInput ? englishInput.value : ""),
              arabic: normalizeText(arabicInput ? arabicInput.value : ""),
              note: normalizeText(noteInput ? noteInput.value : ""),
              state: STATE_VALUES.includes(stateInput ? stateInput.value : "") ? stateInput.value : "learning",
              category: normalizeText(categoryInput ? categoryInput.value : "") || UNCATEGORIZED
            };
            if (!nextWord.english || !nextWord.arabic) {
              setMessage("Please enter both English and Arabic.", "error");
              return;
            }
            const success = options.onSave(nextWord);
            if (success) closeModal();
          }
        }
      ]
    });
    const modalStateInput = document.getElementById("modal-state-input");
    const modalCategoryInput = document.getElementById("modal-category-input");
    const modalAddCategoryBtn = document.getElementById("modal-add-category-btn");
    if (modalStateInput) modalStateInput.value = options.initialWord.state || "learning";
    if (modalCategoryInput) modalCategoryInput.value = categories.includes(options.initialWord.category) ? options.initialWord.category : UNCATEGORIZED;
    if (modalAddCategoryBtn) {
      modalAddCategoryBtn.addEventListener("click", () => {
        const proposed = window.prompt("Enter new category name:");
        const category = normalizeText(proposed);
        if (!category) return;
        if (findCategoryCaseInsensitive(category)) {
          showCategoryExistsWarning();
          return;
        }
        categories = mergeCategories(categories.concat([category]));
        saveCategories();
        renderCategoryOptions();
        renderCategoryList();
        renderPracticeFilters();
        if (modalCategoryInput) {
          const option = document.createElement("option");
          option.value = category;
          option.textContent = category;
          modalCategoryInput.appendChild(option);
          modalCategoryInput.value = category;
        }
        setMessage(`Category "${category}" added.`, "success");
      });
    }
  }

  function openModal(config) {
    dom.modalTitle.textContent = config.title;
    dom.modalContent.innerHTML = "";
    dom.modalActions.innerHTML = "";
    if (config.contentNode) dom.modalContent.appendChild(config.contentNode);
    config.actions.forEach((action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action.label;
      if (action.className) button.className = action.className;
      button.addEventListener("click", action.onClick);
      dom.modalActions.appendChild(button);
    });
    dom.modalOverlay.hidden = false;
  }

  function showProtectedCategoryWarning(action) {
    const textMessage = action === "rename"
      ? "This category cannot be renamed."
      : "This category cannot be deleted.";
    setMessage(textMessage, "error");
    const text = document.createElement("p");
    text.textContent = textMessage;
    openModal({
      title: "Warning",
      contentNode: text,
      actions: [{ label: "OK", className: "ghost-btn", onClick: closeModal }]
    });
  }

  function showCategoryExistsWarning() {
    const textMessage = "This category already exists.";
    setMessage(textMessage, "error");
    const text = document.createElement("p");
    text.textContent = textMessage;
    openModal({
      title: "Warning",
      contentNode: text,
      actions: [{ label: "OK", className: "ghost-btn", onClick: closeModal }]
    });
  }

  function closeModal() {
    dom.modalOverlay.hidden = true;
    dom.modalTitle.textContent = "";
    dom.modalContent.innerHTML = "";
    dom.modalActions.innerHTML = "";
  }

  function setImportSummary(importedCount, skippedCount) {
    dom.statusMessage.className = "message status-message success";
    dom.statusMessage.innerHTML = `${importedCount} words imported. ${skippedCount} skipped due to duplicates/invalid format.`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ghost-btn";
    button.textContent = "Show skipped words";
    button.addEventListener("click", openSkippedWordsModal);
    dom.statusMessage.appendChild(document.createTextNode(" "));
    dom.statusMessage.appendChild(button);
  }

  function parseImportText(text) {
    const lines = text.split(/\r?\n/);
    const addedWords = [];
    const skipped = [];
    const pendingEnglish = new Set(words.map((item) => item.english.toLowerCase()));
    const pendingArabic = new Set(words.map((item) => normalizeText(item.arabic)));
    lines.forEach((line, lineIdx) => {
      const raw = normalizeText(line);
      if (!raw) return;
      const parsed = parseImportLine(raw);
      if (!parsed) {
        skipped.push({ line: lineIdx + 1, english: "", arabic: "", reason: `Line ${lineIdx + 1}: invalid format` });
        return;
      }
      const english = normalizeText(parsed.english);
      const arabic = normalizeText(parsed.arabic);
      if (!english || !arabic) {
        skipped.push({ line: lineIdx + 1, english, arabic, reason: `Line ${lineIdx + 1}: missing English or Arabic` });
        return;
      }
      const englishKey = english.toLowerCase();
      const arabicKey = normalizeText(arabic);
      if (pendingEnglish.has(englishKey) || pendingArabic.has(arabicKey)) {
        skipped.push({ line: lineIdx + 1, english, arabic, reason: `Line ${lineIdx + 1}: duplicate English or Arabic` });
        return;
      }
      pendingEnglish.add(englishKey);
      pendingArabic.add(arabicKey);
      addedWords.push({ english, arabic, note: "", state: "learning", category: UNCATEGORIZED });
    });
    return { addedWords, skipped };
  }

  function parseImportLine(raw) {
    const explicit = raw.match(/^(.+?)\s*(=|-|;)\s*(.+)$/);
    if (explicit) return { english: explicit[1], arabic: explicit[3] };
    const whitespace = raw.match(/^(\S+)\s+(.+)$/);
    if (whitespace) return { english: whitespace[1], arabic: whitespace[2] };
    return null;
  }

  function mergeCategories(extra) {
    const merged = DEFAULT_CATEGORIES.concat(extra).concat(words.map((word) => word.category || UNCATEGORIZED));
    return Array.from(new Set(merged.map((item) => normalizeText(item)).filter(Boolean))).sort((a, b) => a.localeCompare(b));
  }

  function findCategoryCaseInsensitive(name) {
    const key = normalizeText(name).toLowerCase();
    return categories.find((item) => item.toLowerCase() === key) || null;
  }

  function getDuplicateMessage(english, arabic, ignoreIndex) {
    const englishKey = normalizeText(english).toLowerCase();
    const arabicKey = normalizeText(arabic);
    const duplicateEnglish = words.some((item, index) => index !== ignoreIndex && item.english.toLowerCase() === englishKey);
    if (duplicateEnglish) return `Duplicate rejected: English word "${english}" already exists.`;
    const duplicateArabic = words.some((item, index) => index !== ignoreIndex && normalizeText(item.arabic) === arabicKey);
    if (duplicateArabic) return `Duplicate rejected: Arabic word "${arabic}" already exists.`;
    return "";
  }

  function getRequestedPracticeCount(availableCount) {
    if (availableCount <= 0) return 0;
    const requested = getSanitizedPracticeCount();
    return Math.min(availableCount, requested);
  }

  function getSanitizedPracticeCount() {
    const raw = Number.parseInt(dom.practiceWordCount.value, 10);
    if (!Number.isInteger(raw) || raw <= 0) return PRACTICE_DEFAULT_COUNT;
    if (raw < PRACTICE_DEFAULT_COUNT) return PRACTICE_DEFAULT_COUNT;
    return Math.round(raw / 5) * 5;
  }

  function shuffleArray(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  function getEditIconSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  }

  function getAddIconSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';
  }

  function getDeleteIconSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';
  }

  function saveWords() {
    localStorage.setItem(WORDS_KEY, JSON.stringify(words));
  }

  function saveCategories() {
    localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
  }

  function setMessage(text, type) {
    dom.statusMessage.textContent = text;
    dom.statusMessage.className = `message status-message ${type || ""}`.trim();
  }

  function setInlineError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;
    errorEl.textContent = message;
    inputEl.classList.add("input-invalid");
  }

  function clearInlineError(inputEl, errorEl) {
    if (!inputEl || !errorEl) return;
    errorEl.textContent = "";
    inputEl.classList.remove("input-invalid");
  }

  function readJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch (_error) {
      return null;
    }
  }

  function normalizeText(value) {
    return String(value || "").trim();
  }

  function capitalize(value) {
    const text = normalizeText(value).toLowerCase();
    return text ? text[0].toUpperCase() + text.slice(1) : "";
  }

  function sanitizeWord(word) {
    return {
      english: normalizeText(word.english),
      arabic: normalizeText(word.arabic),
      note: normalizeText(word.note),
      state: STATE_VALUES.includes(word.state) ? word.state : "learning",
      category: normalizeText(word.category) || UNCATEGORIZED
    };
  }

  function isValidWord(word) {
    return (
      word &&
      typeof word.english === "string" &&
      typeof word.arabic === "string" &&
      typeof word.category === "string" &&
      STATE_VALUES.includes(word.state)
    );
  }

  function escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function timeAgo(timestamp) {
    if (!timestamp || Number.isNaN(timestamp)) return "just now";
    const seconds = Math.floor(Math.max(0, Date.now() - timestamp) / 1000);
    if (seconds < 60) return `${seconds} sec ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`;
    const weeks = Math.floor(days / 7);
    if (weeks < 5) return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
    const months = Math.floor(days / 30);
    if (months < 12) return `${months} month${months > 1 ? "s" : ""} ago`;
    const years = Math.floor(days / 365);
    return `${years} year${years > 1 ? "s" : ""} ago`;
  }
})();

