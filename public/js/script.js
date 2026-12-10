/* ==========================================================================
   Tron VLE — Mission Countdown Timer
   ========================================================================== */

const FULL_DASH_ARRAY = 283;
const WARNING_THRESHOLD = 30;
const ALERT_THRESHOLD = 10;

const COLOR_CODES = {
  info: { color: 'green' },
  warning: { color: 'orange', threshold: WARNING_THRESHOLD },
  alert: { color: 'red', threshold: ALERT_THRESHOLD },
};

let TIME_LIMIT = 180;
let timePassed = 0;
let timeLeft = TIME_LIMIT;
let timerInterval = null;
let timerExpired = false;
let remainingPathColor = COLOR_CODES.info.color;

function formatTime(time) {
  const safe = Math.max(0, time);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds < 10 ? `0${seconds}` : seconds}`;
}

function initTimerRing() {
  const host = document.getElementById('app');
  if (!host) return;
  host.innerHTML = `
    <div class="base-timer" role="timer" aria-label="Mission countdown timer">
      <svg class="base-timer__svg" viewBox="0 0 100 100" aria-hidden="true">
        <g class="base-timer__circle">
          <circle class="base-timer__path-elapsed" cx="50" cy="50" r="45"></circle>
          <path
            id="base-timer-path-remaining"
            stroke-dasharray="283"
            class="base-timer__path-remaining ${remainingPathColor}"
            d="M 50, 50 m -45, 0 a 45,45 0 1,0 90,0 a 45,45 0 1,0 -90,0"
          ></path>
        </g>
      </svg>
      <span id="base-timer-label" class="base-timer__label">${formatTime(timeLeft)}</span>
    </div>
  `;
}

function setRemainingPathColor(left) {
  const path = document.getElementById('base-timer-path-remaining');
  if (!path) return;
  path.classList.remove(COLOR_CODES.info.color, COLOR_CODES.warning.color, COLOR_CODES.alert.color);
  if (left <= COLOR_CODES.alert.threshold) {
    path.classList.add(COLOR_CODES.alert.color);
  } else if (left <= COLOR_CODES.warning.threshold) {
    path.classList.add(COLOR_CODES.warning.color);
  } else {
    path.classList.add(COLOR_CODES.info.color);
  }
}

function calculateTimeFraction() {
  const raw = timeLeft / TIME_LIMIT;
  return raw - (1 / TIME_LIMIT) * (1 - raw);
}

function setCircleDasharray() {
  const path = document.getElementById('base-timer-path-remaining');
  if (!path) return;
  const dash = `${Math.max(0, calculateTimeFraction() * FULL_DASH_ARRAY).toFixed(0)} 283`;
  path.setAttribute('stroke-dasharray', dash);
}

function onTimesUp() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerExpired = true;

  const label = document.getElementById('base-timer-label');
  if (label) label.textContent = '0:00';

  const prevScore = parseInt(localStorage.getItem('current_scores') || '0', 10);
  const updatedScore = Math.max(0, prevScore - 5);
  localStorage.setItem('current_scores', String(updatedScore));
  localStorage.setItem('last_scores', String(updatedScore));

  const scoreEl = document.getElementById('score_here');
  if (scoreEl) scoreEl.textContent = String(updatedScore);

  const banner = document.getElementById('timer-alert');
  if (banner) {
    banner.hidden = false;
  }
}

function startTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timePassed += 1;
    timeLeft = Math.max(0, TIME_LIMIT - timePassed);

    const label = document.getElementById('base-timer-label');
    if (label) label.textContent = formatTime(timeLeft);

    setCircleDasharray();
    setRemainingPathColor(timeLeft);

    if (timeLeft <= 0) {
      onTimesUp();
    }
  }, 1000);
}

function starTimer() {
  startTimer();
}

function pauseTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function resumeTimer() {
  if (!timerExpired && !timerInterval) startTimer();
}

function resetTimer(seconds = 180) {
  pauseTimer();
  TIME_LIMIT = seconds;
  timePassed = 0;
  timeLeft = TIME_LIMIT;
  timerExpired = false;
  initTimerRing();
}

window.isTimerExpired = () => timerExpired;

document.addEventListener('DOMContentLoaded', () => {
  initTimerRing();
  if (document.body.dataset.autostartTimer === 'true') {
    startTimer();
  }
});
