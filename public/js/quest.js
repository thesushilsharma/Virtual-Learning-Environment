/* ==========================================================================
   Tron VLE — Unified Quest Workspace Controller
   ========================================================================== */

(() => {
  'use strict';

  function showFeedback(type, message) {
    const box = document.getElementById('quest-feedback');
    const icon = document.getElementById('quest-feedback-icon');
    const text = document.getElementById('quest-feedback-text');
    if (!box || !text) return;

    box.className = `status-banner status-banner--${type}`;
    if (icon) {
      icon.textContent = type === 'success' ? '[OK]' : type === 'danger' ? '[ERR]' : '[INFO]';
    }
    text.textContent = message;
    box.hidden = false;
  }

  function initScoreSync() {
    const scoreEl = document.getElementById('score_here');
    const currentScore = parseInt(localStorage.getItem('current_scores') || '0', 10) || 0;
    if (!localStorage.getItem('current_scores')) {
      localStorage.setItem('current_scores', '0');
    }
    if (scoreEl) scoreEl.textContent = String(currentScore);
  }

  function initVoiceBriefing() {
    const playBtn = document.getElementById('voice-play-btn');
    const voiceSelect = document.getElementById('voices');
    const speechEl = document.getElementById('speech');
    if (!playBtn || !voiceSelect || !speechEl) return;

    if (!('speechSynthesis' in window)) {
      playBtn.disabled = true;
      playBtn.textContent = 'Voice Unavailable';
      return;
    }

    let voices = [];
    let currentVoice = null;
    let speaking = false;

    const populateVoices = () => {
      voices = window.speechSynthesis.getVoices();
      voiceSelect.innerHTML = '';
      if (!voices.length) {
        const opt = document.createElement('option');
        opt.textContent = 'System default voice';
        voiceSelect.appendChild(opt);
        return;
      }

      voices.forEach((voice, idx) => {
        const option = document.createElement('option');
        option.value = String(idx);
        option.textContent = `${voice.name} (${voice.lang})${voice.default ? ' [default]' : ''}`;
        if (voice.default && !currentVoice) {
          currentVoice = voice;
          option.selected = true;
        }
        voiceSelect.appendChild(option);
      });

      if (!currentVoice && voices.length) {
        currentVoice = voices[0];
        voiceSelect.selectedIndex = 0;
      }
    };

    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;

    voiceSelect.addEventListener('change', () => {
      const idx = parseInt(voiceSelect.value, 10);
      if (!Number.isNaN(idx) && voices[idx]) currentVoice = voices[idx];
    });

    playBtn.addEventListener('click', () => {
      if (speaking) {
        window.speechSynthesis.cancel();
        speaking = false;
        playBtn.setAttribute('aria-pressed', 'false');
        playBtn.classList.remove('speaking-indicator');
        playBtn.textContent = 'Play Voice Briefing';
        return;
      }

      const toSay = speechEl.value.trim();
      if (!toSay) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(toSay);
      if (currentVoice) utterance.voice = currentVoice;

      utterance.addEventListener('start', () => {
        speaking = true;
        playBtn.setAttribute('aria-pressed', 'true');
        playBtn.classList.add('speaking-indicator');
        playBtn.textContent = 'Stop Briefing';
      });

      const resetState = () => {
        speaking = false;
        playBtn.setAttribute('aria-pressed', 'false');
        playBtn.classList.remove('speaking-indicator');
        playBtn.textContent = 'Play Voice Briefing';
      };

      utterance.addEventListener('end', resetState);
      utterance.addEventListener('error', resetState);
      window.speechSynthesis.speak(utterance);
    });
  }

  function initQuestForm() {
    const workspace = document.getElementById('quest-workspace');
    const form = document.getElementById('form1');
    const input = document.getElementById('email_found');
    const redoBtn = document.getElementById('redo');
    const nextNavBtn = document.getElementById('btn-next-quest');

    if (!workspace || !form || !input) return;

    const questNum = parseInt(workspace.dataset.questNum || '1', 10);
    const nextUrl = workspace.dataset.nextUrl || '/dashboard';
    const expectedAnswer = (workspace.dataset.expectedAnswer || '').trim();
    const requireExact = workspace.dataset.requireExact === 'true';

    localStorage.setItem('current_task_num', String(questNum));

    const completeMission = () => {
      const val = input.value.trim();
      if (!val) {
        input.setAttribute('aria-invalid', 'true');
        showFeedback('danger', 'Enter your mission finding before submitting.');
        window.tronUI?.playTone('error');
        input.focus();
        return;
      }

      if (requireExact && expectedAnswer && val !== expectedAnswer) {
        input.setAttribute('aria-invalid', 'true');
        showFeedback('danger', 'That confirmation token does not match the target intel. Check your dork query and retry.');
        window.tronUI?.playTone('error');
        input.focus();
        return;
      }

      input.setAttribute('aria-invalid', 'false');
      const currentScore = parseInt(localStorage.getItem('current_scores') || '0', 10) || 0;
      const expired = typeof window.isTimerExpired === 'function' ? window.isTimerExpired() : false;
      const inc = expired ? 5 : 10;
      const updatedScore = currentScore + inc;

      localStorage.setItem('current_scores', String(updatedScore));
      localStorage.setItem('last_scores', String(updatedScore));
      localStorage.setItem('last_task_num', String(Math.min(8, questNum + 1)));

      const scoreEl = document.getElementById('score_here');
      if (scoreEl) scoreEl.textContent = String(updatedScore);

      if (typeof window.pauseTimer === 'function') window.pauseTimer();
      window.tronUI?.playTone('success');
      showFeedback('success', `Accepted (+${inc} pts). Advancing to next mission stage...`);

      setTimeout(() => {
        window.location.assign(nextUrl);
      }, 650);
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      completeMission();
    });

    if (nextNavBtn) {
      nextNavBtn.addEventListener('click', () => {
        if (requireExact && !input.value.trim()) {
          showFeedback('warning', 'Submit a valid finding first to unlock the next mission.');
          input.focus();
          return;
        }
        if (input.value.trim()) {
          completeMission();
        } else {
          window.location.assign(nextUrl);
        }
      });
    }

    if (redoBtn) {
      redoBtn.addEventListener('click', () => {
        input.value = '';
        input.setAttribute('aria-invalid', 'false');
        const box = document.getElementById('quest-feedback');
        if (box) box.hidden = true;
        window.tronUI?.playTone('click');
        input.focus();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initScoreSync();
    initVoiceBriefing();
    initQuestForm();
  });
})();
