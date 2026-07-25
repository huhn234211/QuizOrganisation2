/**
 * script.js
 * Main application logic for the Organisationsstrukturen Quiz.
 * Manages screens, quiz flow, user interactions, and integrates all modules.
 */

class App {
  constructor() {
    this.storage = new StorageManager();
    this.parser = new DocxParser();
    this.statsMgr = new StatsManager(this.storage);
    this.questions = [];
    this.session = null;
    this.settings = this.storage.getSettings();
    this.timerInterval = null;
    this.confettiActive = false;
    this.confettiParticles = [];
    this.currentScreen = 'dashboard';
    this.init();
  }

  // ==================== INIT ====================

  init() {
    this.loadQuestions();
    this.setupEventListeners();
    this.applyTheme();
    this.checkResume();
    this.renderDashboard();
    this.renderNav();
  }

  loadQuestions() {
    this.questions = this.storage.getQuestions();
  }

  // ==================== NAVIGATION ====================

  showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('screen-' + id);
    if (target) target.classList.add('active');
    this.currentScreen = id;
    this.renderNav();
    window.scrollTo(0, 0);
  }

  renderNav() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.screen === this.currentScreen);
      btn.setAttribute('aria-current', btn.dataset.screen === this.currentScreen ? 'page' : 'false');
    });
  }

  // ==================== EVENT LISTENERS ====================

  setupEventListeners() {
    // Nav
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => this.showScreen(btn.dataset.screen));
    });

    // Theme
    document.getElementById('theme-toggle').addEventListener('click', () => this.toggleTheme());

    // Fullscreen
    document.getElementById('fullscreen-btn').addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    });

    // Upload
    const fileInput = document.getElementById('file-input');
    fileInput.addEventListener('change', e => {
      if (e.target.files[0]) this.handleFileUpload(e.target.files[0]);
    });

    // Quiz mode selection
    document.getElementById('mode-select').addEventListener('change', e => {
      const secSelect = document.getElementById('section-select');
      secSelect.classList.toggle('hidden', e.target.value !== 'section');
    });

    // Start quiz
    document.getElementById('start-quiz-btn').addEventListener('click', () => this.startQuiz());

    // Resume
    document.getElementById('resume-btn').addEventListener('click', () => this.resumeQuiz());
    document.getElementById('discard-btn').addEventListener('click', () => {
      this.confirm('Quiz verwerfen?', 'Der gespeicherte Fortschritt wird gelöscht.', () => {
        this.storage.clearSession();
        document.getElementById('resume-card').classList.add('hidden');
      });
    });

    // Quiz nav
    document.getElementById('nav-prev').addEventListener('click', () => this.prevQuestion());
    document.getElementById('nav-next').addEventListener('click', () => this.nextQuestion());
    document.getElementById('nav-skip').addEventListener('click', () => this.skipQuestion());
    document.getElementById('quiz-exit').addEventListener('click', () => {
      this.confirm('Quiz beenden?', 'Ihr Fortschritt wurde gespeichert.', () => this.endQuiz());
    });
    document.getElementById('quiz-jump-btn').addEventListener('click', () => this.openJumpModal());

    // Results
    document.getElementById('res-review-btn').addEventListener('click', () => {
      this.showScreen('review');
      this.showReview('all');
    });
    document.getElementById('res-retry-btn').addEventListener('click', () => this.retryIncorrect());
    document.getElementById('res-dashboard-btn').addEventListener('click', () => this.showScreen('dashboard'));

    // Review filters
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.showReview(btn.dataset.filter);
      });
    });

    document.getElementById('review-back-btn').addEventListener('click', () => this.showScreen('results'));
    document.getElementById('review-dashboard-btn').addEventListener('click', () => this.showScreen('dashboard'));

    // Bank search/filter
    document.getElementById('bank-search').addEventListener('input', () => this.renderBank());
    document.getElementById('bank-filter-section').addEventListener('change', () => this.renderBank());
    document.getElementById('bank-filter-status').addEventListener('change', () => this.renderBank());

    // Stats export/import
    document.getElementById('export-csv-btn').addEventListener('click', () => this.exportCSV());
    document.getElementById('export-json-btn').addEventListener('click', () => this.exportJSON());
    document.getElementById('import-json-btn').addEventListener('click', () => document.getElementById('import-file').click());
    document.getElementById('import-file').addEventListener('change', e => this.importJSON(e.target.files[0]));
    document.getElementById('reset-stats-btn').addEventListener('click', () => {
      this.confirm('Statistiken löschen?', 'Alle Statistiken werden unwiderruflich gelöscht.', () => {
        this.storage.setLongTermStats({
          totalQuizzes: 0, avgScore: 0, highestScore: 0, lowestScore: 100,
          avgAccuracy: 0, totalQuestionsAnswered: 0, totalCorrect: 0,
          totalIncorrect: 0, totalSkipped: 0, avgCompletionTime: 0,
          bestSection: '-', worstSection: '-', frequentlyMissed: [], questionHistory: {}
        });
        this.storage.setHistory([]);
        this.renderStats();
        this.showToast('Statistiken zurückgesetzt', 'success');
      });
    });

    // Settings
    document.getElementById('set-auto-advance').addEventListener('change', e => {
      this.settings.autoAdvance = e.target.checked;
      this.storage.setSettings(this.settings);
    });
    document.getElementById('set-show-feedback').addEventListener('change', e => {
      this.settings.showFeedback = e.target.checked;
      this.storage.setSettings(this.settings);
    });
    document.getElementById('set-sound').addEventListener('change', e => {
      this.settings.sound = e.target.checked;
      this.storage.setSettings(this.settings);
    });
    document.getElementById('set-confetti').addEventListener('change', e => {
      this.settings.confetti = e.target.checked;
      this.storage.setSettings(this.settings);
    });

    document.getElementById('clear-questions-btn').addEventListener('click', () => {
      this.confirm('Fragen löschen?', 'Alle importierten Fragen werden gelöscht.', () => {
        this.storage.clearQuestionsOnly();
        this.questions = [];
        this.renderDashboard();
        this.showToast('Fragen gelöscht', 'success');
      });
    });
    document.getElementById('clear-stats-btn').addEventListener('click', () => {
      this.confirm('Statistiken löschen?', 'Alle Statistiken werden gelöscht.', () => {
        this.storage.setLongTermStats({
          totalQuizzes: 0, avgScore: 0, highestScore: 0, lowestScore: 100,
          avgAccuracy: 0, totalQuestionsAnswered: 0, totalCorrect: 0,
          totalIncorrect: 0, totalSkipped: 0, avgCompletionTime: 0,
          bestSection: '-', worstSection: '-', frequentlyMissed: [], questionHistory: {}
        });
        this.storage.setHistory([]);
        this.showToast('Statistiken zurückgesetzt', 'success');
      });
    });
    document.getElementById('clear-all-btn').addEventListener('click', () => {
      this.confirm('Alles löschen?', 'ALLE Daten werden unwiderruflich gelöscht.', () => {
        this.storage.clearAll();
        this.questions = [];
        this.session = null;
        this.renderDashboard();
        this.showToast('Alle Daten gelöscht', 'success');
      });
    });

    // Modal actions
    document.getElementById('modal-resume-yes').addEventListener('click', () => {
      this.closeModals();
      this.resumeQuiz();
    });
    document.getElementById('modal-resume-no').addEventListener('click', () => {
      this.closeModals();
      this.storage.clearSession();
    });
    document.getElementById('modal-jump-close').addEventListener('click', () => this.closeModals());
    document.getElementById('confirm-yes').addEventListener('click', () => {
      if (this._confirmCallback) this._confirmCallback();
      this._confirmCallback = null;
      this.closeModals();
    });
    document.getElementById('confirm-no').addEventListener('click', () => {
      this._confirmCallback = null;
      this.closeModals();
    });
    document.getElementById('modal-overlay').addEventListener('click', e => {
      if (e.target.id === 'modal-overlay') this.closeModals();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', e => this.handleKeydown(e));

    // Confetti canvas resize
    window.addEventListener('resize', () => this.resizeConfetti());
  }

  // ==================== THEME ====================

  applyTheme() {
    document.documentElement.setAttribute('data-theme', this.settings.darkMode ? 'dark' : 'light');
  }

  toggleTheme() {
    this.settings.darkMode = !this.settings.darkMode;
    this.storage.setSettings(this.settings);
    this.applyTheme();
  }

  // ==================== UPLOAD ====================

  async handleFileUpload(file) {
    const loading = document.getElementById('upload-loading');
    const errorBox = document.getElementById('upload-error');
    loading.classList.remove('hidden');
    errorBox.classList.add('hidden');

    try {
      const buffer = await file.arrayBuffer();
      const result = await this.parser.parse(buffer);

      if (result.errors.length > 0) {
        errorBox.innerHTML = result.errors.join('<br>');
        errorBox.classList.remove('hidden');
      }

      if (result.questions.length === 0) {
        errorBox.textContent = 'Keine Fragen gefunden. Bitte prüfen Sie das Dokumentformat.';
        errorBox.classList.remove('hidden');
        loading.classList.add('hidden');
        return;
      }

      this.questions = result.questions;
      this.storage.setQuestions(this.questions);
      this.showToast(`${result.questions.length} Fragen in ${result.summary.sections.length} Übungen importiert`, 'success');
      this.renderDashboard();
      loading.classList.add('hidden');
    } catch (err) {
      console.error(err);
      errorBox.textContent = 'Fehler beim Parsen: ' + err.message;
      errorBox.classList.remove('hidden');
      loading.classList.add('hidden');
    }
  }

  // ==================== DASHBOARD ====================

  renderDashboard() {
    const hasQuestions = this.questions.length > 0;
    document.getElementById('upload-area').classList.toggle('hidden', hasQuestions);
    document.getElementById('dashboard-content').classList.toggle('hidden', !hasQuestions);

    if (!hasQuestions) return;

    // Summary
    const lt = this.storage.getLongTermStats();
    document.getElementById('dash-total').textContent = this.questions.length;
    document.getElementById('dash-sections').textContent = new Set(this.questions.map(q => q.section)).size;
    document.getElementById('dash-avg').textContent = (lt.avgAccuracy || 0) + '%';

    // Streak (from latest session or history)
    const history = this.storage.getHistory();
    let streak = 0;
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].score >= 70) streak++;
      else break;
    }
    document.getElementById('dash-streak').textContent = streak;

    // Section select
    const secSelect = document.getElementById('section-select');
    const sections = [...new Set(this.questions.map(q => q.section))];
    secSelect.innerHTML = '<option value="">Übung wählen...</option>' +
      sections.map(s => `<option value="${this.escapeHtml(s)}">${this.escapeHtml(s)}</option>`).join('');

    // Progress
    const qHist = lt.questionHistory || {};
    const answeredIds = Object.keys(qHist);
    const totalProgress = this.questions.length > 0 ? Math.round((answeredIds.length / this.questions.length) * 100) : 0;
    document.getElementById('progress-total-bar').style.width = totalProgress + '%';
    document.getElementById('progress-total-text').textContent = totalProgress + '%';

    const secList = document.getElementById('section-progress-list');
    secList.innerHTML = sections.map(sec => {
      const secQs = this.questions.filter(q => q.section === sec);
      const secAnswered = secQs.filter(q => qHist[q.id]).length;
      const pct = Math.round((secAnswered / secQs.length) * 100);
      return `
        <div class="section-progress-item">
          <span>${this.escapeHtml(sec)}</span>
          <span>${secAnswered}/${secQs.length} (${pct}%)</span>
        </div>
        <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
      `;
    }).join('');

    // Resume card
    const saved = this.storage.getSession();
    const resumeCard = document.getElementById('resume-card');
    if (saved && saved.questions && saved.questions.length > 0) {
      resumeCard.classList.remove('hidden');
      document.getElementById('resume-text').textContent =
        `Sie haben ein ${saved.mode === 'all' ? 'vollständiges Quiz' : 'Quiz'} mit ${saved.questions.length} Fragen am ${new Date(saved.timestamp).toLocaleString()} gestartet.`;
    } else {
      resumeCard.classList.add('hidden');
    }
  }

  // ==================== QUIZ START ====================

  startQuiz(modeOverride = null, questionsOverride = null) {
    const mode = modeOverride || document.getElementById('mode-select').value;
    let pool = questionsOverride ? questionsOverride : [...this.questions];

    if (!questionsOverride) {
      if (mode === 'section') {
        const sec = document.getElementById('section-select').value;
        if (!sec) { this.showToast('Bitte wählen Sie eine Übung aus', 'error'); return; }
        pool = this.questions.filter(q => q.section === sec);
      } else if (mode === 'random') {
        pool = this.shuffleArray([...this.questions]).slice(0, 30);
      } else if (mode === 'incorrect') {
        const inc = this.storage.getIncorrect();
        pool = this.questions.filter(q => inc[q.id]);
        if (pool.length === 0) { this.showToast('Keine falsch beantworteten Fragen vorhanden', 'info'); return; }
      } else if (mode === 'bookmarks') {
        const bm = this.storage.getBookmarks();
        pool = this.questions.filter(q => bm[q.id]);
        if (pool.length === 0) { this.showToast('Keine markierten Fragen vorhanden', 'info'); return; }
      }
    }

    if (pool.length === 0) { this.showToast('Keine Fragen verfügbar', 'error'); return; }

    const qShuffle = document.getElementById('opt-shuffle-questions').checked;
    const aShuffle = document.getElementById('opt-shuffle-answers').checked;

    if (qShuffle) pool = this.shuffleArray(pool);

    const answerMappings = {};
    if (aShuffle) {
      pool.forEach(q => {
        answerMappings[q.id] = this.shuffleArray(['a', 'b', 'c', 'd']);
      });
    } else {
      pool.forEach(q => { answerMappings[q.id] = ['a', 'b', 'c', 'd']; });
    }

    this.session = {
      mode,
      sectionId: mode === 'section' ? document.getElementById('section-select').value : null,
      questionOrderRandomized: qShuffle,
      answerOrderRandomized: aShuffle,
      questions: pool,
      currentIndex: 0,
      answers: {},
      skipped: [],
      startTime: Date.now(),
      elapsedTime: 0,
      answerMappings,
      timestamp: Date.now()
    };

    this.storage.setSession(this.session);
    this.showScreen('quiz');
    this.startTimer();
    this.renderQuestion();
  }

  // ==================== TIMER & SESSION ====================

  startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      if (!this.session) return;
      this.session.elapsedTime = Math.floor((Date.now() - this.session.startTime) / 1000);
      this.updateTimerDisplay();
      this.saveSession();
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) { clearInterval(this.timerInterval); this.timerInterval = null; }
  }

  updateTimerDisplay() {
    const el = document.getElementById('quiz-timer');
    if (el && this.session) el.textContent = '⏱️ ' + this.formatTime(this.session.elapsedTime);
  }

  saveSession() {
    if (this.session) {
      this.session.timestamp = Date.now();
      this.storage.setSession(this.session);
    }
  }

  checkResume() {
    const saved = this.storage.getSession();
    if (saved && saved.questions && saved.questions.length > 0) {
      setTimeout(() => {
        if (this.currentScreen === 'dashboard') {
          this.openModal('modal-resume');
        }
      }, 600);
    }
  }

  resumeQuiz() {
    const saved = this.storage.getSession();
    if (!saved || !saved.questions) return;
    this.session = saved;
    const qMap = new Map(this.questions.map(q => [q.id, q]));
    this.session.questions = saved.questions.map(q => qMap.get(q.id) || q).filter(Boolean);
    this.showScreen('quiz');
    this.startTimer();
    this.renderQuestion();
  }

  // ==================== QUIZ RENDERING ====================

  renderQuestion() {
    if (!this.session) return;
    const { questions, currentIndex, answers, answerMappings } = this.session;
    const q = questions[currentIndex];
    if (!q) return;

    const hasAnswered = answers[q.id] !== undefined && answers[q.id] !== null;
    const isSkipped = answers[q.id] === 'skipped';
    const mapping = answerMappings[q.id] || ['a', 'b', 'c', 'd'];

    document.getElementById('quiz-progress-text').textContent = `Frage ${currentIndex + 1} von ${questions.length}`;
    document.getElementById('quiz-progress-bar').style.width = `${((currentIndex + 1) / questions.length) * 100}%`;
    document.getElementById('question-section').textContent = q.section;
    document.getElementById('question-number').textContent = `Frage ${q.number}`;
    document.getElementById('question-text').textContent = q.text;

    const container = document.getElementById('answers-container');
    container.innerHTML = '';
    const correctAns = q.userCorrectedAnswer || q.correctAnswer;

    mapping.forEach((origLetter, idx) => {
      const btn = document.createElement('button');
      btn.className = 'answer-btn';
      btn.setAttribute('data-idx', idx);
      btn.setAttribute('data-letter', origLetter);
      btn.innerHTML = `<span class="answer-letter">${origLetter.toUpperCase()}</span><span>${this.escapeHtml(q.answers[origLetter])}</span>`;

      if (hasAnswered && !isSkipped) {
        btn.disabled = true;
        const userAns = answers[q.id];
        if (origLetter === correctAns) btn.classList.add('correct');
        else if (origLetter === userAns) btn.classList.add('incorrect');
      } else if (isSkipped) {
        btn.disabled = true;
      }

      btn.addEventListener('click', () => this.handleAnswer(origLetter));
      container.appendChild(btn);
    });

    const fb = document.getElementById('feedback-area');
    const fbContent = document.getElementById('feedback-content');
    if (hasAnswered && !isSkipped && this.settings.showFeedback) {
      fb.classList.remove('hidden');
      const userAns = answers[q.id];
      if (userAns === correctAns) {
        fb.className = 'feedback-area correct';
        fbContent.textContent = '✅ Richtig!';
      } else {
        fb.className = 'feedback-area incorrect';
        fbContent.textContent = `❌ Falsch. Richtige Antwort: ${correctAns.toUpperCase()}) ${q.answers[correctAns]}`;
      }
    } else if (isSkipped) {
      fb.classList.remove('hidden');
      fb.className = 'feedback-area';
      fbContent.textContent = '⏭️ Übersprungen';
    } else {
      fb.classList.add('hidden');
    }

    document.getElementById('nav-prev').disabled = currentIndex === 0;
    document.getElementById('nav-next').textContent = currentIndex === questions.length - 1 ? 'Auswerten →' : 'Weiter →';

    this.renderQuestionGrid();

    setTimeout(() => {
      const firstBtn = container.querySelector('.answer-btn');
      if (firstBtn && !firstBtn.disabled) firstBtn.focus();
    }, 50);
  }

  renderQuestionGrid() {
    const grid = document.getElementById('question-grid');
    if (!this.session) return;
    const { questions, currentIndex, answers } = this.session;
    grid.innerHTML = '';
    questions.forEach((q, i) => {
      const btn = document.createElement('button');
      btn.className = 'grid-btn';
      btn.textContent = i + 1;
      btn.title = `Zu Frage ${i + 1} springen`;
      const ans = answers[q.id];
      const correctAns = q.userCorrectedAnswer || q.correctAnswer;
      if (ans === 'skipped') btn.classList.add('skipped');
      else if (ans) {
        btn.classList.add('answered');
        if (ans === correctAns) btn.classList.add('correct');
        else btn.classList.add('incorrect');
      }
      if (i === currentIndex) btn.classList.add('current');
      btn.addEventListener('click', () => { this.session.currentIndex = i; this.renderQuestion(); });
      grid.appendChild(btn);
    });
  }

  // ==================== ANSWER HANDLING ====================

  handleAnswer(letter) {
    if (!this.session) return;
    const q = this.session.questions[this.session.currentIndex];
    if (!q || this.session.answers[q.id]) return;

    const correctAns = q.userCorrectedAnswer || q.correctAnswer;
    const isCorrect = letter === correctAns;

    this.session.answers[q.id] = letter;
    this.saveSession();

    if (!isCorrect) {
      this.storage.recordIncorrect(q.id, q.text, q.section);
    } else {
      this.storage.clearIncorrectForQuestion(q.id);
    }

    this.renderQuestion();

    const autoAdv = this.settings.autoAdvance || document.getElementById('opt-auto-advance').checked;
    if (autoAdv) {
      setTimeout(() => this.nextQuestion(), 2000);
    }
  }

  skipQuestion() {
    if (!this.session) return;
    const q = this.session.questions[this.session.currentIndex];
    if (!q || this.session.answers[q.id]) return;
    this.session.answers[q.id] = 'skipped';
    this.session.skipped.push(q.id);
    this.saveSession();
    this.renderQuestion();
  }

  nextQuestion() {
    if (!this.session) return;
    if (this.session.currentIndex < this.session.questions.length - 1) {
      this.session.currentIndex++;
      this.renderQuestion();
    } else {
      this.endQuiz();
    }
  }

  prevQuestion() {
    if (!this.session || this.session.currentIndex <= 0) return;
    this.session.currentIndex--;
    this.renderQuestion();
  }

  endQuiz() {
    this.stopTimer();
    this.saveSession();
    this.showScreen('results');
    this.renderResults();
  }

  // ==================== RESULTS ====================

  renderResults() {
    if (!this.session) return;
    const quizStats = this.statsMgr.calculateQuizStats(this.session, this.session.questions);
    this.statsMgr.updateLongTermStats(quizStats, this.session.mode, this.session.sectionId);

    document.getElementById('res-correct').textContent = quizStats.correct;
    document.getElementById('res-incorrect').textContent = quizStats.incorrect;
    document.getElementById('res-skipped').textContent = quizStats.skipped;
    document.getElementById('result-percent').textContent = quizStats.accuracy + '%';
    document.getElementById('result-grade').textContent = quizStats.grade;
    document.getElementById('result-time').textContent = this.formatTime(quizStats.elapsed);
    document.getElementById('res-avg-time').textContent = this.formatTime(quizStats.avgTime) + ' / Frage';
    document.getElementById('res-best-streak').textContent = quizStats.bestStreak;
    document.getElementById('res-worst-streak').textContent = quizStats.worstStreak;

    const circle = document.getElementById('result-circle-fill');
    circle.setAttribute('stroke-dasharray', `${quizStats.accuracy}, 100`);

    setTimeout(() => {
      this.statsMgr.drawPieChart('pie-chart', quizStats.correct, quizStats.incorrect, quizStats.skipped);
      this.statsMgr.drawBarChart('bar-chart', quizStats.sectionStats);
    }, 100);

    if (this.settings.confetti && quizStats.accuracy > 90) {
      this.startConfetti();
      setTimeout(() => this.stopConfetti(), 5000);
    }

    this.storage.clearSession();
    this.session = null;
  }

  retryIncorrect() {
    const inc = this.storage.getIncorrect();
    const pool = this.questions.filter(q => inc[q.id]);
    if (pool.length === 0) {
      this.showToast('Keine falsch beantworteten Fragen vorhanden', 'info');
      return;
    }
    this.startQuiz('incorrect', pool);
  }

  // ==================== REVIEW ====================

  showReview(filter) {
    const list = document.getElementById('review-list');
    if (!this.session) { list.innerHTML = '<p>Keine Quiz-Daten vorhanden.</p>'; return; }

    const { questions, answers } = this.session;
    let filtered = questions.map(q => {
      const ans = answers[q.id];
      const correctAns = q.userCorrectedAnswer || q.correctAnswer;
      let status = 'unanswered';
      if (ans === 'skipped') status = 'skipped';
      else if (ans === correctAns) status = 'correct';
      else if (ans) status = 'incorrect';
      return { q, ans, correctAns, status };
    });

    if (filter === 'incorrect') filtered = filtered.filter(x => x.status === 'incorrect');
    if (filter === 'skipped') filtered = filtered.filter(x => x.status === 'skipped');

    list.innerHTML = filtered.map(({ q, ans, correctAns, status }, idx) => {
      const mapping = this.session.answerMappings[q.id] || ['a','b','c','d'];
      const answerEls = mapping.map(orig => {
        const isCorrect = orig === correctAns;
        const isUser = orig === ans;
        let cls = 'review-answer';
        if (isCorrect) cls += ' correct';
        if (isUser) cls += ' user';
        if (isUser && !isCorrect) cls += ' incorrect';
        return `<div class="${cls}">${orig.toUpperCase()}) ${this.escapeHtml(q.answers[orig])}${isCorrect ? ' ✅' : ''}${isUser && !isCorrect ? ' ❌' : ''}</div>`;
      }).join('');

      return `
        <div class="review-item ${status}">
          <div class="review-item-header">
            <div>
              <div class="review-item-title">${this.escapeHtml(q.text)}</div>
              <div class="review-item-meta">
                <span class="badge">${this.escapeHtml(q.section)}</span>
                <span class="badge badge-outline">Frage ${q.number}</span>
              </div>
            </div>
            <span class="badge ${status === 'correct' ? '' : 'badge-outline'}">${status === 'correct' ? 'Richtig' : status === 'incorrect' ? 'Falsch' : 'Übersprungen'}</span>
          </div>
          <div class="review-answers">${answerEls}</div>
        </div>
      `;
    }).join('');
  }

  // ==================== QUESTION BANK ====================

  renderBank() {
    const search = document.getElementById('bank-search').value.toLowerCase();
    const secFilter = document.getElementById('bank-filter-section').value;
    const statusFilter = document.getElementById('bank-filter-status').value;
    const lt = this.storage.getLongTermStats();
    const qHist = lt.questionHistory || {};
    const incorrect = this.storage.getIncorrect();
    const bookmarks = this.storage.getBookmarks();

    let filtered = this.questions.filter(q => {
      if (search && !q.text.toLowerCase().includes(search) && !q.section.toLowerCase().includes(search)) return false;
      if (secFilter && q.section !== secFilter) return false;
      if (statusFilter === 'correct' && (!qHist[q.id] || qHist[q.id].correct === 0)) return false;
      if (statusFilter === 'incorrect' && !incorrect[q.id]) return false;
      if (statusFilter === 'unanswered' && (qHist[q.id] || incorrect[q.id])) return false;
      if (statusFilter === 'bookmarked' && !bookmarks[q.id]) return false;
      return true;
    });

    const list = document.getElementById('bank-list');
    if (filtered.length === 0) {
      list.innerHTML = '<p style="color:var(--text-secondary)">Keine Fragen gefunden.</p>';
      return;
    }

    list.innerHTML = filtered.map(q => {
      const isBookmarked = bookmarks[q.id];
      const currentCorrect = q.userCorrectedAnswer || q.correctAnswer || '-';
      return `
        <div class="bank-item">
          <div class="bank-item-header">
            <span class="badge">${this.escapeHtml(q.section)}</span>
            <span class="badge badge-outline">Frage ${q.number}</span>
          </div>
          <div class="bank-item-text">${this.escapeHtml(q.text)}</div>
          <div class="bank-item-actions">
            <label>Richtige Antwort:
              <select class="correct-select" data-id="${q.id}">
                <option value="" ${!q.userCorrectedAnswer ? 'selected' : ''}>Auto (${currentCorrect.toUpperCase()})</option>
                <option value="a" ${q.userCorrectedAnswer === 'a' ? 'selected' : ''}>A</option>
                <option value="b" ${q.userCorrectedAnswer === 'b' ? 'selected' : ''}>B</option>
                <option value="c" ${q.userCorrectedAnswer === 'c' ? 'selected' : ''}>C</option>
                <option value="d" ${q.userCorrectedAnswer === 'd' ? 'selected' : ''}>D</option>
              </select>
            </label>
            <button class="bookmark-btn ${isBookmarked ? 'active' : ''}" data-id="${q.id}" title="Markieren">★</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('.correct-select').forEach(sel => {
      sel.addEventListener('change', e => {
        const q = this.questions.find(x => x.id === e.target.dataset.id);
        if (q) {
          q.userCorrectedAnswer = e.target.value || null;
          this.storage.setQuestions(this.questions);
          this.showToast('Korrektur gespeichert', 'success');
        }
      });
    });

    list.querySelectorAll('.bookmark-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        const id = e.target.dataset.id;
        const active = this.storage.toggleBookmark(id);
        e.target.classList.toggle('active', active);
      });
    });
  }

  // ==================== STATISTICS ====================

  renderStats() {
    const lt = this.storage.getLongTermStats();
    document.getElementById('lt-quizzes').textContent = lt.totalQuizzes;
    document.getElementById('lt-avg').textContent = (lt.avgAccuracy || 0) + '%';
    document.getElementById('lt-best').textContent = (lt.highestScore || 0) + '%';
    document.getElementById('lt-total').textContent = lt.totalQuestionsAnswered || 0;

    const missedList = document.getElementById('missed-list');
    const missed = (lt.frequentlyMissed || []).slice(0, 10);
    missedList.innerHTML = missed.length
      ? missed.map(m => `
          <div class="missed-item">
            <span>${this.escapeHtml(m.text.substring(0, 80))}${m.text.length > 80 ? '...' : ''}</span>
            <span class="missed-count">${m.count}x falsch</span>
          </div>
        `).join('')
      : '<p style="color:var(--text-secondary)">Noch keine Daten.</p>';

    const history = this.storage.getHistory();
    setTimeout(() => {
      this.statsMgr.drawHistoryChart('history-chart', history);
    }, 100);
  }

  // ==================== SETTINGS ====================

  renderSettings() {
    document.getElementById('set-auto-advance').checked = this.settings.autoAdvance;
    document.getElementById('set-show-feedback').checked = this.settings.showFeedback;
    document.getElementById('set-sound').checked = this.settings.sound;
    document.getElementById('set-confetti').checked = this.settings.confetti;
  }

  // ==================== MODALS ====================

  openModal(id) {
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.querySelectorAll('#modal-overlay > .modal').forEach(m => m.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
  }

  closeModals() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.querySelectorAll('#modal-overlay > .modal').forEach(m => m.classList.add('hidden'));
  }

  confirm(title, text, onYes) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-text').textContent = text;
    this._confirmCallback = onYes;
    this.openModal('modal-confirm');
  }

  openJumpModal() {
    if (!this.session) return;
    const grid = document.getElementById('jump-grid');
    grid.innerHTML = '';
    this.session.questions.forEach((q, i) => {
      const btn = document.createElement('button');
      btn.className = 'grid-btn';
      btn.textContent = i + 1;
      if (this.session.answers[q.id]) btn.classList.add('answered');
      if (i === this.session.currentIndex) btn.classList.add('current');
      btn.addEventListener('click', () => {
        this.session.currentIndex = i;
        this.renderQuestion();
        this.closeModals();
      });
      grid.appendChild(btn);
    });
    this.openModal('modal-jump');
  }

  // ==================== EXPORT / IMPORT ====================

  exportCSV() {
    const lt = this.storage.getLongTermStats();
    const history = this.storage.getHistory();
    let csv = 'Datum,Modus,Bereich,Ergebnis%,Zeit(s)\n';
    history.forEach(h => {
      csv += `${h.date},${h.mode},${h.section},${h.score},${h.time}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz-statistiken.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('CSV exportiert', 'success');
  }

  exportJSON() {
    const data = this.storage.exportAll();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('JSON exportiert', 'success');
  }

  importJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const res = this.storage.importAll(e.target.result);
      if (res.success) {
        this.loadQuestions();
        this.renderDashboard();
        this.showToast('Daten importiert', 'success');
      } else {
        this.showToast('Import fehlgeschlagen: ' + res.error, 'error');
      }
    };
    reader.readAsText(file);
  }

  // ==================== KEYBOARD ====================

  handleKeydown(e) {
    if (this.currentScreen === 'quiz' && this.session) {
      if (e.key >= '1' && e.key <= '4') {
        const idx = parseInt(e.key) - 1;
        const q = this.session.questions[this.session.currentIndex];
        const mapping = this.session.answerMappings[q.id];
        if (mapping && !this.session.answers[q.id]) {
          this.handleAnswer(mapping[idx]);
        }
      }
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.nextQuestion();
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.prevQuestion();
      }
      if (e.key.toLowerCase() === 'j') {
        this.openJumpModal();
      }
      if (e.key.toLowerCase() === 's') {
        this.skipQuestion();
      }
    }

    if (e.key.toLowerCase() === 'f') {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    }
    if (e.key.toLowerCase() === 'd' || e.key.toLowerCase() === 't') {
      this.toggleTheme();
    }
    if (e.key === 'Escape') {
      this.closeModals();
    }
  }

  // ==================== CONFETTI ====================

  startConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    canvas.classList.remove('hidden');
    this.confettiActive = true;
    this.confettiParticles = [];
    for (let i = 0; i < 120; i++) {
      this.confettiParticles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        r: Math.random() * 6 + 2,
        d: Math.random() * 10 + 2,
        color: `hsl(${Math.random() * 360}, 80%, 60%)`,
        tilt: Math.random() * 10,
        tiltAngle: Math.random() * 10,
        tiltAngleIncr: Math.random() * 0.07 + 0.05
      });
    }
    this.animateConfetti();
  }

  animateConfetti() {
    if (!this.confettiActive) return;
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    this.confettiParticles.forEach(p => {
      p.tiltAngle += p.tiltAngleIncr;
      p.y += (Math.cos(p.d) + 3 + p.r / 2) / 2;
      p.x += Math.sin(0);
      p.tilt = Math.sin(p.tiltAngle) * 15;

      ctx.beginPath();
      ctx.lineWidth = p.r / 2;
      ctx.strokeStyle = p.color;
      ctx.moveTo(p.x + p.tilt + p.r / 2, p.y);
      ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 2);
      ctx.stroke();

      if (p.y > canvas.height) {
        p.x = Math.random() * canvas.width;
        p.y = -10;
      }
    });

    requestAnimationFrame(() => this.animateConfetti());
  }

  stopConfetti() {
    this.confettiActive = false;
    const canvas = document.getElementById('confetti-canvas');
    canvas.classList.add('hidden');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  resizeConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  // ==================== UTILITIES ====================

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  }

  formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
