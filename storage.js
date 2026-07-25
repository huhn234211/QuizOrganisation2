/**
 * storage.js
 * LocalStorage wrapper with error handling, versioning, and separate namespaces.
 */

const STORAGE_KEYS = {
  QUESTIONS: 'quiz_questions_v1',
  SESSION: 'quiz_session_v1',
  SETTINGS: 'quiz_settings_v1',
  BOOKMARKS: 'quiz_bookmarks_v1',
  INCORRECT: 'quiz_incorrect_v1',
  LONG_TERM_STATS: 'quiz_lt_stats_v1',
  HISTORY: 'quiz_history_v1'
};

class StorageManager {
  constructor() {
    this.prefix = 'orgquiz_';
  }

  _key(name) {
    return this.prefix + name;
  }

  _safeParse(json, fallback = null) {
    try {
      return JSON.parse(json);
    } catch {
      return fallback;
    }
  }

  getQuestions() {
    const data = localStorage.getItem(this._key(STORAGE_KEYS.QUESTIONS));
    return this._safeParse(data, []);
  }

  setQuestions(questions) {
    try {
      localStorage.setItem(this._key(STORAGE_KEYS.QUESTIONS), JSON.stringify(questions));
      return true;
    } catch (e) {
      console.error('Storage error (questions):', e);
      return false;
    }
  }

  getSession() {
    const data = localStorage.getItem(this._key(STORAGE_KEYS.SESSION));
    return this._safeParse(data, null);
  }

  setSession(session) {
    try {
      localStorage.setItem(this._key(STORAGE_KEYS.SESSION), JSON.stringify(session));
      return true;
    } catch (e) {
      console.error('Storage error (session):', e);
      return false;
    }
  }

  clearSession() {
    localStorage.removeItem(this._key(STORAGE_KEYS.SESSION));
  }

  getSettings() {
    const data = localStorage.getItem(this._key(STORAGE_KEYS.SETTINGS));
    return this._safeParse(data, {
      darkMode: false,
      autoAdvance: false,
      showFeedback: true,
      sound: false,
      confetti: true
    });
  }

  setSettings(settings) {
    localStorage.setItem(this._key(STORAGE_KEYS.SETTINGS), JSON.stringify(settings));
  }

  getBookmarks() {
    const data = localStorage.getItem(this._key(STORAGE_KEYS.BOOKMARKS));
    return this._safeParse(data, {});
  }

  setBookmarks(bookmarks) {
    localStorage.setItem(this._key(STORAGE_KEYS.BOOKMARKS), JSON.stringify(bookmarks));
  }

  isBookmarked(questionId) {
    const b = this.getBookmarks();
    return !!b[questionId];
  }

  toggleBookmark(questionId) {
    const b = this.getBookmarks();
    if (b[questionId]) {
      delete b[questionId];
    } else {
      b[questionId] = true;
    }
    this.setBookmarks(b);
    return !!b[questionId];
  }

  getIncorrect() {
    const data = localStorage.getItem(this._key(STORAGE_KEYS.INCORRECT));
    return this._safeParse(data, {});
  }

  setIncorrect(incorrect) {
    localStorage.setItem(this._key(STORAGE_KEYS.INCORRECT), JSON.stringify(incorrect));
  }

  recordIncorrect(questionId, questionText, section) {
    const inc = this.getIncorrect();
    if (!inc[questionId]) {
      inc[questionId] = { count: 0, text: questionText, section };
    }
    inc[questionId].count++;
    inc[questionId].lastSeen = Date.now();
    this.setIncorrect(inc);
  }

  clearIncorrectForQuestion(questionId) {
    const inc = this.getIncorrect();
    delete inc[questionId];
    this.setIncorrect(inc);
  }

  getLongTermStats() {
    const data = localStorage.getItem(this._key(STORAGE_KEYS.LONG_TERM_STATS));
    return this._safeParse(data, {
      totalQuizzes: 0,
      avgScore: 0,
      highestScore: 0,
      lowestScore: 100,
      avgAccuracy: 0,
      totalQuestionsAnswered: 0,
      totalCorrect: 0,
      totalIncorrect: 0,
      totalSkipped: 0,
      avgCompletionTime: 0,
      bestSection: '-',
      worstSection: '-',
      frequentlyMissed: [],
      questionHistory: {}
    });
  }

  setLongTermStats(stats) {
    localStorage.setItem(this._key(STORAGE_KEYS.LONG_TERM_STATS), JSON.stringify(stats));
  }

  getHistory() {
    const data = localStorage.getItem(this._key(STORAGE_KEYS.HISTORY));
    return this._safeParse(data, []);
  }

  setHistory(history) {
    localStorage.setItem(this._key(STORAGE_KEYS.HISTORY), JSON.stringify(history));
  }

  addHistoryEntry(entry) {
    const history = this.getHistory();
    history.push(entry);
    if (history.length > 100) history.shift();
    this.setHistory(history);
  }

  exportAll() {
    const payload = {
      questions: this.getQuestions(),
      bookmarks: this.getBookmarks(),
      incorrect: this.getIncorrect(),
      longTermStats: this.getLongTermStats(),
      history: this.getHistory(),
      settings: this.getSettings(),
      exportedAt: new Date().toISOString()
    };
    return JSON.stringify(payload, null, 2);
  }

  importAll(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (data.questions) this.setQuestions(data.questions);
      if (data.bookmarks) this.setBookmarks(data.bookmarks);
      if (data.incorrect) this.setIncorrect(data.incorrect);
      if (data.longTermStats) this.setLongTermStats(data.longTermStats);
      if (data.history) this.setHistory(data.history);
      if (data.settings) this.setSettings(data.settings);
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  clearAll() {
    Object.values(STORAGE_KEYS).forEach(k => {
      localStorage.removeItem(this._key(k));
    });
  }

  clearQuestionsOnly() {
    localStorage.removeItem(this._key(STORAGE_KEYS.QUESTIONS));
    this.clearSession();
  }
}

window.StorageManager = StorageManager;
