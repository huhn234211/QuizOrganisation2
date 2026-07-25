/**
 * statistics.js
 * Calculates quiz statistics and renders charts using HTML5 Canvas.
 */

class StatsManager {
  constructor(storage) {
    this.storage = storage;
  }

  /**
   * Calculates end-of-quiz statistics.
   */
  calculateQuizStats(session, questions) {
    let correct = 0, incorrect = 0, skipped = 0;
    let bestStreak = 0, worstStreak = 0;
    let currentCorrectStreak = 0, currentIncorrectStreak = 0;
    const sectionStats = {};

    questions.forEach(q => {
      const userAns = session.answers[q.id];
      const correctAns = q.userCorrectedAnswer || q.correctAnswer;
      const sec = q.section;

      if (!sectionStats[sec]) {
        sectionStats[sec] = { total: 0, correct: 0 };
      }
      sectionStats[sec].total++;

      if (userAns === 'skipped' || userAns === undefined || userAns === null) {
        skipped++;
        currentCorrectStreak = 0;
        currentIncorrectStreak = 0;
      } else if (userAns === correctAns) {
        correct++;
        sectionStats[sec].correct++;
        currentCorrectStreak++;
        currentIncorrectStreak = 0;
        bestStreak = Math.max(bestStreak, currentCorrectStreak);
      } else {
        incorrect++;
        currentIncorrectStreak++;
        currentCorrectStreak = 0;
        worstStreak = Math.max(worstStreak, currentIncorrectStreak);
      }
    });

    const totalAnswered = correct + incorrect + skipped;
    const accuracy = totalAnswered > 0 ? Math.round((correct / totalAnswered) * 100) : 0;
    const grade = this._grade(accuracy);
    const elapsed = session.elapsedTime || 0;
    const avgTime = totalAnswered > 0 ? Math.round(elapsed / totalAnswered) : 0;

    return {
      total: totalAnswered,
      correct,
      incorrect,
      skipped,
      accuracy,
      grade,
      elapsed,
      avgTime,
      bestStreak,
      worstStreak,
      sectionStats
    };
  }

  _grade(accuracy) {
    if (accuracy >= 97) return '1,0 (Sehr gut)';
    if (accuracy >= 90) return '1,3 (Sehr gut)';
    if (accuracy >= 85) return '1,7 (Gut)';
    if (accuracy >= 80) return '2,0 (Gut)';
    if (accuracy >= 75) return '2,3 (Gut)';
    if (accuracy >= 70) return '2,7 (Befriedigend)';
    if (accuracy >= 65) return '3,0 (Befriedigend)';
    if (accuracy >= 60) return '3,3 (Befriedigend)';
    if (accuracy >= 55) return '3,7 (Ausreichend)';
    if (accuracy >= 50) return '4,0 (Ausreichend)';
    return '5,0 (Nicht bestanden)';
  }

  /**
   * Updates long-term statistics after a quiz.
   */
  updateLongTermStats(quizStats, mode, section) {
    const lt = this.storage.getLongTermStats();

    lt.totalQuizzes++;
    lt.totalQuestionsAnswered += quizStats.total;
    lt.totalCorrect += quizStats.correct;
    lt.totalIncorrect += quizStats.incorrect;
    lt.totalSkipped += quizStats.skipped;

    // Running average accuracy
    lt.avgAccuracy = Math.round(
      ((lt.avgAccuracy * (lt.totalQuizzes - 1)) + quizStats.accuracy) / lt.totalQuizzes
    );

    // Score = accuracy for simplicity
    lt.highestScore = Math.max(lt.highestScore, quizStats.accuracy);
    lt.lowestScore = Math.min(lt.lowestScore, quizStats.accuracy);

    // Avg completion time (seconds)
    lt.avgCompletionTime = Math.round(
      ((lt.avgCompletionTime * (lt.totalQuizzes - 1)) + quizStats.elapsed) / lt.totalQuizzes
    );

    // Update per-question history
    if (!lt.questionHistory) lt.questionHistory = {};
    questions.forEach(q => {
      const userAns = session.answers[q.id];
      if (!userAns || userAns === 'skipped') return;
      const correctAns = q.userCorrectedAnswer || q.correctAnswer;
      if (!lt.questionHistory[q.id]) {
        lt.questionHistory[q.id] = { correct: 0, total: 0, text: q.text, section: q.section };
      }
      lt.questionHistory[q.id].total++;
      if (userAns === correctAns) {
        lt.questionHistory[q.id].correct++;
      }
      lt.questionHistory[q.id].lastDate = new Date().toISOString();
    });

    // Best / worst section
    const secEntries = Object.entries(quizStats.sectionStats);
    if (secEntries.length > 0) {
      const sorted = secEntries
        .filter(([, v]) => v.total > 0)
        .map(([name, v]) => ({ name, acc: v.correct / v.total }))
        .sort((a, b) => b.acc - a.acc);
      if (sorted.length > 0) {
        lt.bestSection = sorted[0].name;
        lt.worstSection = sorted[sorted.length - 1].name;
      }
    }

    // Frequently missed
    const incorrectMap = this.storage.getIncorrect();
    lt.frequentlyMissed = Object.values(incorrectMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    this.storage.setLongTermStats(lt);

    this.storage.addHistoryEntry({
      date: new Date().toISOString(),
      score: quizStats.accuracy,
      accuracy: quizStats.accuracy,
      time: quizStats.elapsed,
      mode,
      section: section || 'Alle'
    });
  }

  // ==================== Canvas Charts ====================

  drawPieChart(canvasId, correct, incorrect, skipped) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width, h = rect.height;
    const cx = w / 2, cy = h / 2;
    const radius = Math.min(w, h) / 2 - 16;
    const total = correct + incorrect + skipped;
    if (total === 0) return;

    const data = [
      { value: correct, color: '#10b981', label: 'Richtig' },
      { value: incorrect, color: '#ef4444', label: 'Falsch' },
      { value: skipped, color: '#f59e0b', label: 'Übersprungen' }
    ];

    let startAngle = -Math.PI / 2;
    data.forEach(slice => {
      if (slice.value === 0) return;
      const angle = (slice.value / total) * 2 * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, startAngle + angle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--bg-card').trim() || '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      startAngle += angle;
    });

    // Legend
    let ly = h - 20;
    data.forEach(slice => {
      if (slice.value === 0) return;
      ctx.fillStyle = slice.color;
      ctx.fillRect(10, ly - 8, 10, 10);
      ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-primary').trim() || '#000';
      ctx.font = '12px sans-serif';
      ctx.fillText(`${slice.label}: ${slice.value}`, 26, ly);
      ly -= 18;
    });
  }

  drawBarChart(canvasId, sectionStats) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width, h = rect.height;
    const padding = { top: 24, right: 16, bottom: 60, left: 40 };
    const chartW = w - padding.left - padding.right;
    const chartH = h - padding.top - padding.bottom;

    const entries = Object.entries(sectionStats);
    if (entries.length === 0) return;

    const barWidth = Math.min(40, chartW / entries.length - 8);
    const maxAcc = 100;

    ctx.clearRect(0, 0, w, h);

    // Axes
    ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--border').trim() || '#ccc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, h - padding.bottom);
    ctx.lineTo(w - padding.right, h - padding.bottom);
    ctx.stroke();

    // Y labels
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-secondary').trim() || '#666';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 5; i++) {
      const y = h - padding.bottom - (i / 5) * chartH;
      ctx.fillText(`${i * 20}%`, padding.left - 6, y + 4);
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(w - padding.right, y);
      ctx.strokeStyle = 'rgba(150,150,150,0.15)';
      ctx.stroke();
    }

    // Bars
    entries.forEach(([name, stats], i) => {
      const acc = stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
      const barH = (acc / maxAcc) * chartH;
      const x = padding.left + i * (chartW / entries.length) + (chartW / entries.length - barWidth) / 2;
      const y = h - padding.bottom - barH;

      ctx.fillStyle = acc >= 70 ? '#10b981' : acc >= 50 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(x, y, barWidth, barH);

      // X label
      ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-secondary').trim() || '#666';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.save();
      ctx.translate(x + barWidth / 2, h - padding.bottom + 12);
      ctx.rotate(Math.PI / 6);
      ctx.fillText(name.replace('Übung ', 'Ü'), 0, 0);
      ctx.restore();
    });
  }

  drawHistoryChart(canvasId, history) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width, h = rect.height;
    const padding = { top: 24, right: 16, bottom: 32, left: 40 };
    const chartW = w - padding.left - padding.right;
    const chartH = h - padding.top - padding.bottom;

    const data = history.slice(-20);
    if (data.length === 0) return;

    ctx.clearRect(0, 0, w, h);

    // Axes
    ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--border').trim() || '#ccc';
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, h - padding.bottom);
    ctx.lineTo(w - padding.right, h - padding.bottom);
    ctx.stroke();

    // Y labels
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-secondary').trim() || '#666';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 5; i++) {
      const y = h - padding.bottom - (i / 5) * chartH;
      ctx.fillText(`${i * 20}%`, padding.left - 6, y + 4);
    }

    // Line
    const stepX = chartW / (data.length - 1 || 1);
    ctx.beginPath();
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2;
    data.forEach((entry, i) => {
      const x = padding.left + i * stepX;
      const y = h - padding.bottom - (entry.accuracy / 100) * chartH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Points
    data.forEach((entry, i) => {
      const x = padding.left + i * stepX;
      const y = h - padding.bottom - (entry.accuracy / 100) * chartH;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#2563eb';
      ctx.fill();
    });
  }
}

window.StatsManager = StatsManager;
