/* ==========================================================================
   Tron VLE — Unified Quest Workspace Controller (Express 5 API + Speech)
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
    const textInput = document.getElementById('email_found');
    const radioInputs = Array.from(form ? form.querySelectorAll('input[type="radio"][name="email"]') : []);
    const submitBtn = document.getElementById('btn');
    const redoBtn = document.getElementById('redo');
    const nextNavBtn = document.getElementById('btn-next-quest');

    if (!workspace || !form || (!textInput && radioInputs.length === 0)) return;

    const questNum = parseInt(workspace.dataset.questNum || '1', 10);
    const nextUrl = workspace.dataset.nextUrl || '/dashboard';
    const isCompleted = workspace.dataset.completed === 'true';

    const getAnswer = () => {
      if (radioInputs.length > 0) {
        const checked = radioInputs.find((r) => r.checked);
        return checked ? checked.value.trim() : '';
      }
      return textInput ? textInput.value.trim() : '';
    };

    const focusPrimaryInput = () => {
      if (radioInputs.length > 0) radioInputs[0].focus();
      else if (textInput) textInput.focus();
    };

    const completeMission = async () => {
      const answer = getAnswer();
      if (!answer) {
        if (textInput) textInput.setAttribute('aria-invalid', 'true');
        showFeedback(
          'danger',
          radioInputs.length > 0
            ? 'Select an answer option before submitting.'
            : 'Enter your mission finding before submitting.',
        );
        window.tronUI?.playTone('error');
        focusPrimaryInput();
        return;
      }

      const expired = typeof window.isTimerExpired === 'function' ? window.isTimerExpired() : false;
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await fetch(`/api/quests/${questNum}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answer, withinWindow: !expired }),
        });

        const data = await res.json();
        if (!res.ok || !data.accepted) {
          if (textInput) textInput.setAttribute('aria-invalid', 'true');
          showFeedback('danger', data.message || 'Submission rejected.');
          window.tronUI?.playTone('error');
          focusPrimaryInput();
          return;
        }

        if (textInput) textInput.setAttribute('aria-invalid', 'false');
        const scoreEl = document.getElementById('score_here');
        if (scoreEl && typeof data.totalScore === 'number') {
          scoreEl.textContent = String(data.totalScore);
        }

        if (typeof window.pauseTimer === 'function') window.pauseTimer();
        window.tronUI?.playTone('success');
        showFeedback('success', data.message || 'Accepted. Advancing...');
        window.tronUI?.toast?.({
          title: `Task ${String(questNum).padStart(2, '0')} cleared`,
          description: data.message || 'Progress saved.',
          variant: 'success',
        });

        setTimeout(() => {
          window.location.assign(data.nextUrl || nextUrl);
        }, 650);
      } catch (_) {
        showFeedback('danger', 'Network error submitting finding. Check server connection.');
        window.tronUI?.playTone('error');
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void completeMission();
    });

    if (nextNavBtn) {
      nextNavBtn.addEventListener('click', () => {
        const answer = getAnswer();
        if (answer) {
          void completeMission();
          return;
        }
        if (isCompleted) {
          window.location.assign(nextUrl);
          return;
        }
        showFeedback('warning', 'Complete and submit this quest first to unlock the next story stage.');
        window.tronUI?.toast?.({
          title: 'Story Mode locked',
          description: 'Submit the current task to unlock the next stage.',
          variant: 'warning',
        });
        focusPrimaryInput();
      });
    }

    if (redoBtn) {
      redoBtn.addEventListener('click', () => {
        if (textInput) {
          textInput.value = '';
          textInput.setAttribute('aria-invalid', 'false');
        }
        radioInputs.forEach((r) => { r.checked = false; });
        const box = document.getElementById('quest-feedback');
        if (box) box.hidden = true;
        window.tronUI?.playTone('click');
        focusPrimaryInput();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initVoiceBriefing();
    initQuestForm();
  });
})();
