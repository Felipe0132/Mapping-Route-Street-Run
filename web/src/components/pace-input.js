import { pad2 } from '../core/format.js';

export const MIN_PACE_SEC = 120; // 02:00
export const MAX_PACE_SEC = 959; // 15:59

/**
 * Vincula controles de pace (−5 s, +5 s, inputs de minutos/segundos e erro opcional) à store.
 */
export function bindPaceControls({
  store,
  minusBtn,
  plusBtn,
  minInput,
  secInput,
  errorEl = null,
  onCommit = null,
}) {
  function syncFromState(paceBaseSec) {
    const mins = Math.floor(paceBaseSec / 60);
    const secs = paceBaseSec % 60;
    if (document.activeElement !== minInput) {
      minInput.value = pad2(mins);
    }
    if (document.activeElement !== secInput) {
      secInput.value = pad2(secs);
    }
    minusBtn.disabled = paceBaseSec <= MIN_PACE_SEC;
    plusBtn.disabled = paceBaseSec >= MAX_PACE_SEC;
  }

  function commitPace(rawTotalSec, showRangeWarning = false) {
    let clamped = rawTotalSec;
    if (rawTotalSec < MIN_PACE_SEC || rawTotalSec > MAX_PACE_SEC) {
      clamped = Math.min(MAX_PACE_SEC, Math.max(MIN_PACE_SEC, rawTotalSec));
      if (showRangeWarning && errorEl) {
        errorEl.textContent = 'Valor ajustado para o limite permitido (02:00 a 15:59 min/km).';
        errorEl.hidden = false;
      }
    } else if (errorEl) {
      errorEl.hidden = true;
      errorEl.textContent = '';
    }
    if (onCommit) {
      onCommit(clamped);
    } else {
      store.setState({ paceBaseSec: clamped });
    }
  }

  function handleDigitsOnly(inputEl) {
    inputEl.value = inputEl.value.replace(/\D/g, '').slice(0, 2);
  }

  function handleInputCommit(isBlur) {
    const mStr = minInput.value.replace(/\D/g, '');
    const sStr = secInput.value.replace(/\D/g, '');
    const mins = mStr === '' ? 0 : parseInt(mStr, 10);
    const secs = sStr === '' ? 0 : parseInt(sStr, 10);
    const rawTotal = mins * 60 + secs;

    if (isBlur) {
      commitPace(rawTotal, rawTotal < MIN_PACE_SEC || rawTotal > MAX_PACE_SEC);
      const latest = store.getState().paceBaseSec;
      minInput.value = pad2(Math.floor(latest / 60));
      secInput.value = pad2(latest % 60);
    } else if (
      mStr !== '' &&
      sStr !== '' &&
      rawTotal >= MIN_PACE_SEC &&
      rawTotal <= MAX_PACE_SEC &&
      secs < 60
    ) {
      commitPace(rawTotal, false);
    }
  }

  minInput.addEventListener('input', () => {
    handleDigitsOnly(minInput);
    handleInputCommit(false);
  });

  secInput.addEventListener('input', () => {
    handleDigitsOnly(secInput);
    handleInputCommit(false);
  });

  minInput.addEventListener('blur', () => handleInputCommit(true));
  secInput.addEventListener('blur', () => handleInputCommit(true));

  [minInput, secInput].forEach((el) => {
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        commitPace(store.getState().paceBaseSec + 5, false);
        const latest = store.getState().paceBaseSec;
        minInput.value = pad2(Math.floor(latest / 60));
        secInput.value = pad2(latest % 60);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        commitPace(store.getState().paceBaseSec - 5, false);
        const latest = store.getState().paceBaseSec;
        minInput.value = pad2(Math.floor(latest / 60));
        secInput.value = pad2(latest % 60);
      } else if (e.key === 'Enter') {
        handleInputCommit(true);
      }
    });
  });

  minusBtn.addEventListener('click', () => {
    commitPace(store.getState().paceBaseSec - 5, false);
  });

  plusBtn.addEventListener('click', () => {
    commitPace(store.getState().paceBaseSec + 5, false);
  });

  let lastPace = null;
  store.subscribe((state) => {
    if (state.paceBaseSec !== lastPace) {
      lastPace = state.paceBaseSec;
      syncFromState(state.paceBaseSec);
    }
  });

  syncFromState(store.getState().paceBaseSec);
}

export function mountPaceInput(container, store, { onCommit = null } = {}) {
  container.innerHTML = `
    <fieldset class="field-group">
      <legend>Pace base no plano</legend>
      <p class="field-hint" id="pace-hint">
        Informe quanto tempo você pretende levar para correr 1 km em terreno plano
      </p>
      <div class="pace-controls">
        <button
          type="button"
          id="pace-minus-btn"
          class="btn-step num"
          aria-label="Diminuir 5 segundos no pace base"
        >−5 s</button>
        <div class="pace-display-inputs" role="group" aria-labelledby="pace-hint">
          <input
            id="pace-min-input"
            class="pace-num-input num"
            type="text"
            inputmode="numeric"
            maxlength="2"
            aria-label="Minutos"
            value="05"
          />
          <span class="pace-colon" aria-hidden="true">:</span>
          <input
            id="pace-sec-input"
            class="pace-num-input num"
            type="text"
            inputmode="numeric"
            maxlength="2"
            aria-label="Segundos"
            value="30"
          />
          <span class="pace-unit">min/km</span>
        </div>
        <button
          type="button"
          id="pace-plus-btn"
          class="btn-step num"
          aria-label="Aumentar 5 segundos no pace base"
        >+5 s</button>
      </div>
      <p id="pace-inline-error" class="inline-error" role="alert" hidden></p>
    </fieldset>
  `;

  bindPaceControls({
    store,
    minusBtn: container.querySelector('#pace-minus-btn'),
    plusBtn: container.querySelector('#pace-plus-btn'),
    minInput: container.querySelector('#pace-min-input'),
    secInput: container.querySelector('#pace-sec-input'),
    errorEl: container.querySelector('#pace-inline-error'),
    onCommit,
  });
}
