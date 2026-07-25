/**
 * parser.js
 * Parses .docx files using Mammoth.js and extracts structured quiz data.
 * Detects sections (Übungen), questions, answers, and bold-formatted correct answers.
 * Excludes the "MC FRAGEN" section at the end of the document.
 */

class DocxParser {
  constructor() {
    this.sections = new Map();
  }

  async parse(arrayBuffer) {
    const result = await mammoth.convertToHtml({ arrayBuffer });
    const html = result.value;
    const doc = new DOMParser().parseFromString(html, 'text/html');

    // Gather all block-level elements in document order
    const blocks = Array.from(doc.body.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, td, div'));

    const questions = [];
    let currentSection = 'Allgemein';
    let currentQuestion = null;
    let answerBuffer = [];
    let mcFragenReached = false;
    let pendingQuestionText = false;

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const text = block.textContent.trim();
      if (!text) continue;

      // Stop parsing as soon as we hit "MC FRAGEN"
      if (/^MC\s*FRAGEN\b/i.test(text)) {
        mcFragenReached = true;
        break;
      }

      // --- Section detection ---
      const isSection = this._isSectionHeader(text);
      if (isSection) {
        if (currentQuestion) {
          this._finalizeQuestion(currentQuestion, answerBuffer, questions);
        }
        currentQuestion = null;
        answerBuffer = [];
        pendingQuestionText = false;
        currentSection = this._normalizeSectionName(text);
        continue;
      }

      // --- Question detection ---
      const qMatch = this._matchQuestion(text);
      if (qMatch) {
        if (currentQuestion) {
          this._finalizeQuestion(currentQuestion, answerBuffer, questions);
        }

        const qNum = qMatch.number;
        let qText = qMatch.text || '';
        qText = this._cleanText(qText);

        currentQuestion = {
          id: `q_${this._slugify(currentSection)}_${qNum}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          section: currentSection,
          number: qNum,
          text: qText,
          answers: {},
          correctAnswer: null,
          userCorrectedAnswer: null,
          hasMultipleBold: false,
          hasNoBold: false,
          isDuplicate: false
        };
        answerBuffer = [];
        pendingQuestionText = !qText;
        continue;
      }

      // --- Multi-line question continuation (no answers yet) ---
      if (currentQuestion && answerBuffer.length === 0) {
        const ansTest = text.match(/^[-–—•\s]*[a-dA-D][.)]\s*/i);
        if (!ansTest) {
          const cleanText = this._cleanText(text);
          if (cleanText) {
            // Append to question text if it's short enough or we were expecting more text
            if (pendingQuestionText || currentQuestion.text.length < 300) {
              currentQuestion.text += (currentQuestion.text ? ' ' : '') + cleanText;
              pendingQuestionText = false;
            }
          }
          continue;
        }
      }

      // --- Answer detection ---
      const ansMatch = text.match(/^[-–—•\s]*([a-dA-D])[.)]\s*(.*)$/is);
      if (ansMatch && currentQuestion) {
        const letter = ansMatch[1].toLowerCase();
        let answerText = ansMatch[2].trim();
        answerText = this._cleanText(answerText);

        // Check if bold in the original HTML
        const htmlContent = block.innerHTML;
        const isBold = /<strong>|<b>/i.test(htmlContent);

        // Only add if we have text or this is a valid answer line
        if (answerText || ansMatch[2] === '') {
          answerBuffer.push({
            letter,
            text: answerText,
            isBold
          });
        }
      }
    }

    // Finalize last question
    if (currentQuestion) {
      this._finalizeQuestion(currentQuestion, answerBuffer, questions);
    }

    return this._validate(questions);
  }

  _cleanText(text) {
    return text.replace(/^\*\*|\*\*$/g, '').trim();
  }

  _isSectionHeader(text) {
    const hasSectionKeyword = /(?:Übung|Fallstudie|ÜBUNG)/i.test(text);
    const looksLikeQuestion = /^Frage\s+[0-9.]+/i.test(text) ||
                              /^[0-9.]+\.\s*(?:Frage|Welche|Was|Wann|Warum|Wie|Wer|Wo|Welcher|Welches)/i.test(text);
    const looksLikeAnswer = /^[-–—•\s]*[a-dA-D][.)]/i.test(text);
    return hasSectionKeyword && !looksLikeQuestion && !looksLikeAnswer && text.length < 150;
  }

  _normalizeSectionName(text) {
    return text
      .replace(/Flashcards:\s*Organisationsstrukturen:\s*/i, '')
      .replace(/Flashcards:\s*/i, '')
      .replace(/^ÜBUNG\s*/i, 'Übung ')
      .trim();
  }

  _matchQuestion(text) {
    // Pattern 1: "Frage 1: ..." or "Frage 1 (zur Vorlesung): ..."
    let m = text.match(/^Frage\s+([0-9.]+(?:\s*\(.*?\))?)\s*[:.)]\s*(.*)$/is);
    if (m) return { number: m[1].replace(/\s*\(.*?\)/, '').trim(), text: m[2] || '' };

    // Pattern 2: "1. Frage: ..."
    m = text.match(/^([0-9.]+)\.\s*Frage\s*[:.)]\s*(.*)$/is);
    if (m) return { number: m[1], text: m[2] || '' };

    // Pattern 3: "1. Was ist..." (Übung 4 style)
    if (!/^[-–—•\s]*[a-dA-D][.)]/i.test(text)) {
      m = text.match(/^([0-9.]+)\.\s*(.*)$/s);
      if (m && m[2] && m[2].length > 3) {
        return { number: m[1], text: m[2] };
      }
    }

    // Pattern 4: Just "Frage 1" without colon (question text on next line)
    m = text.match(/^Frage\s+([0-9.]+)\s*$/i);
    if (m) return { number: m[1], text: '' };

    return null;
  }

  _finalizeQuestion(q, answers, questions) {
    const letters = ['a', 'b', 'c', 'd'];
    let boldCount = 0;
    let correctLetter = null;

    answers.forEach(ans => {
      if (letters.includes(ans.letter)) {
        q.answers[ans.letter] = ans.text;
        if (ans.isBold) {
          boldCount++;
          correctLetter = ans.letter;
        }
      }
    });

    if (boldCount === 0) q.hasNoBold = true;
    if (boldCount > 1) q.hasMultipleBold = true;
    q.correctAnswer = correctLetter;

    // Add question if it has at least 2 answers (some docs have incomplete questions)
    const ansCount = Object.keys(q.answers).length;
    if (ansCount >= 2) {
      questions.push(q);
    }
  }

  _validate(questions) {
    const errors = [];
    const seen = new Map();
    const perSection = {};

    questions.forEach((q) => {
      if (q.hasNoBold && !q.userCorrectedAnswer) {
        errors.push(`⚠️ ${q.section} – Frage ${q.number}: Keine fettgedruckte Antwort gefunden.`);
      }
      if (q.hasMultipleBold) {
        errors.push(`⚠️ ${q.section} – Frage ${q.number}: Mehrere fettgedruckte Antworten gefunden.`);
      }

      const key = q.text.toLowerCase().replace(/\s+/g, ' ').trim();
      if (seen.has(key) && key.length > 10) {
        q.isDuplicate = true;
        const first = seen.get(key);
        if (!first.isDuplicate) {
          errors.push(`⚠️ Duplikat: "${q.text.substring(0, 60)}..." in ${q.section}`);
        }
      } else {
        seen.set(key, q);
      }

      perSection[q.section] = (perSection[q.section] || 0) + 1;
    });

    return {
      questions,
      errors,
      summary: {
        total: questions.length,
        sections: Object.keys(perSection),
        perSection
      }
    };
  }

  _slugify(str) {
    return str.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').substring(0, 30);
  }
}

window.DocxParser = DocxParser;
