import {renderCommandArrows} from '../js/app/command_arrow';
import TrailCanvas from '../js/app/content/trail_canvas';
import Command from '../js/app/domains/Entities/Gestures/Command';
import InputGesture from '../js/app/domains/Entities/InputGesture';
import MousePoint from '../js/app/domains/ValueObjects/MousePoint';
import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';

const inputGesture = new InputGesture();
const option = new LibOption();
const canvasForOption = new TrailCanvas('gestureOptionCanvas', '10002');
let canvasEventAbortController = null;

/**
 * DOM読み込み完了後にコールバックを実行する
 *
 * @param {() => void} callback
 */
const onReady = (callback) => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', callback, { once: true });
  } else {
    callback();
  }
};

/**
 * 要素を表示する
 *
 * @param {HTMLElement | null} element
 */
const showElement = (element) => {
  if (element) {
    element.style.display = '';
  }
};

/**
 * 要素を非表示にする
 *
 * @param {HTMLElement | null} element
 */
const hideElement = (element) => {
  if (element) {
    element.style.display = 'none';
  }
};

(async () => {
  await option.load();
  canvasForOption.setCanvasSize(500, 500);

  /**
   * entry point (DOMContentLoaded)
   */
  onReady(() => {
    initializeAndRegisterEventForTab();

    // 言語設定の変更
    reflectSelectedLanguageToScreen();
    reflectOptionSettingsOnScreen();

    setCanvasStyle(canvasForOption);

    // オプションデータの表示
    // type: テキスト & color
    option.OPTION_ID_LIST.forEach((idName) => {
      const element = document.getElementById(idName);
      if (!element) {
        return;
      }
      element.addEventListener('change', (event) => {
        if (!event.isTrusted) {
          return;
        }
        option.setParam(idName, event.currentTarget.value);
        saveOptions();
      });
    });

    // type: チェックボックス
    const checkIds = ['enabled', 'command_text_on', 'action_text_on', 'trail_on'];
    checkIds.forEach((idName) => {
      const element = document.getElementById(idName);
      if (!element) {
        return;
      }
      element.addEventListener('change', (event) => {
        if (!event.isTrusted) {
          return;
        }
        option.setParam(idName, event.currentTarget.checked);
        saveOptions();
      });
    });

    // type: ラジオボタン
    const radioIds = ['language'];
    radioIds.forEach((idName) => {
      document.querySelectorAll(`input[name="${idName}"]`).forEach((element) => {
        element.addEventListener('change', (event) => {
          if (!event.isTrusted) {
            return;
          }
          option.setParam(idName, event.currentTarget.getAttribute('value'));
          saveOptions();
          reflectSelectedLanguageToScreen();
        });
      });
    });

    registerEventForGesture();
    registerEventForAllReset();

    setupColorWheel();
  });
})();

/**
 * コンテキストメニューの呼び出しをされたときに実行されるイベント。
 * falseを返すと、コンテキストメニューを無効にする。
 */
document.addEventListener('contextmenu', (event) => {
  if (!event.isTrusted) {
    return;
  }
  event.preventDefault();
});

/**
 * create canvas & update style
 *
 * @param {Object} canvas
 */
const setCanvasStyle = (canvas) => {
  canvas.setLineStyle('#000000', 1);

  const ctx = canvas.getCanvas().getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.font = 'bold 30px \'Arial\'';
  ctx.textBaseline = 'top';
  // ctx.fillStyle = '#FF0000';
};

/**
 * オプションの設定内容を画面に反映する
 */
const reflectOptionSettingsOnScreen = () => {
  const checkValues = {
    'action_text_on': option.isActionTextOn(),
    'command_text_on': option.isCommandTextOn(),
    'enabled': option.getEnabled(),
    'trail_on': option.isTrailOn(),
  };
  const radioValues = {
    'language': option.getLanguage(),
  };
  const textValues = {
    'color_code': option.getColorCode(),
    'line_width': option.getLineWidth(),
  };

  // 各DOMに設定値を適用
  Object.keys(textValues).forEach((key) => {
    const inputTextElement = document.getElementById(key);
    if (inputTextElement) {
      inputTextElement.value = textValues[key];
    }
  });

  Object.keys(checkValues).forEach((key) => {
    const checkboxElement = document.getElementById(key);
    if (checkboxElement) {
      checkboxElement.checked = checkValues[key];
    }
  });

  Object.keys(radioValues).forEach((key) => {
    const value = radioValues[key];
    document.querySelectorAll(`input[name="${key}"]`).forEach((radioElement) => {
      if (radioElement.value === value) {
        radioElement.checked = true;
      }
    });
  });

  // ジェスチャー
  option.GESTURE_ID_LIST.forEach((key) => {
    const inputTextElement = document.getElementById(key);
    const setText = option.getParam(key, '');

    if (!inputTextElement || !inputTextElement.classList.contains('input_gesture')) {
      console.error('ジェスチャ設定に必須なDOM要素が見つかりません, {' + key + '}');
      return;
    }

    setGestureInputComponent(inputTextElement, setText);
    hideElement(inputTextElement);
  });
};

/**
 * タブに関する初期化と設定を行う
 */
const initializeAndRegisterEventForTab = () => {
  document.querySelectorAll('.changeTab').forEach((tabElement) => {
    tabElement.addEventListener('click', (event) => {
      if (!event.isTrusted) {
        return;
      }
      reflectActiveTabToScreen(event.currentTarget);
    });
  });

  const defaultActiveTab = document.querySelector('#tab_btn2.changeTab');
  if (defaultActiveTab) {
    reflectActiveTabToScreen(defaultActiveTab);
  }
};

/**
 * アクティブなタブを画面に反映する
 *
 * @param {HTMLElement} target
 */
let currentlySetColorClass = '';
const reflectActiveTabToScreen = (target) => {
  const showBodyId = target.dataset.showBody;
  const setColorClass = target.dataset.setColor;

  document.querySelectorAll('.tabBody').forEach((element) => {
    hideElement(element);
  });
  showElement(document.getElementById(showBodyId));

  const activeTabClass = 'is-active';
  document.querySelectorAll('.tabs li').forEach((element) => {
    element.classList.remove(activeTabClass);
  });
  target.closest('li')?.classList.add(activeTabClass);

  const switchDomList = document.querySelectorAll('.js-switch-color');
  const allChangeableTabs = document.querySelectorAll('.changeTab');
  if (currentlySetColorClass) {
    switchDomList.forEach((element) => element.classList.remove(currentlySetColorClass));
    allChangeableTabs.forEach((element) => element.classList.remove(currentlySetColorClass));
  }
  if (setColorClass) {
    switchDomList.forEach((element) => element.classList.add(setColorClass));
    target.classList.add(setColorClass);
  }
  currentlySetColorClass = setColorClass || '';
};

/**
 * 使用言語の設定を画面に反映する
 */
const reflectSelectedLanguageToScreen = () => {
  const langEnList = document.querySelectorAll('.class_English');
  const langJaList = document.querySelectorAll('.class_Japanese');
  const currentLanguage = option.getLanguage();

  switch (currentLanguage) {
    default:
    // no break;
    case 'English':
      langEnList.forEach((element) => showElement(element));
      langJaList.forEach((element) => hideElement(element));
      break;
    case 'Japanese':
      langEnList.forEach((element) => hideElement(element));
      langJaList.forEach((element) => showElement(element));
      break;
  }

  document.querySelectorAll('input.input_gesture').forEach((target) => {
    const id = target.id;
    const text = lang.gesture[id][currentLanguage];
    const headerCell = target.closest('tr')?.querySelector('th');
    if (headerCell) {
      headerCell.textContent = text;
    }
  });
};

/**
 * Canvasイベントリスナーを解除する
 */
const abortCanvasEvents = () => {
  if (canvasEventAbortController) {
    canvasEventAbortController.abort();
    canvasEventAbortController = null;
  }
};

/**
 * @param {HTMLInputElement} inputElement
 */
const createGestureInputComponent = (inputElement) => {
  const drawCanvas = canvasForOption.getCanvas();
  const ctx = canvasForOption.getContext2d();
  if (!drawCanvas || !ctx) {
    return;
  }

  document.body.appendChild(drawCanvas);
  inputElement.dataset.prevValue = inputElement.value;
  inputGesture.clear();
  canvasForOption.clearCanvas();
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
  ctx.globalAlpha = 1.0;

  [
    option.isJapanese() ? 'この枠内にジェスチャを' : 'Please draw a gesture',
    option.isJapanese() ? '　　描いてください　　' : '   with this frame   ',
  ].forEach((text, index) => {
    canvasForOption.drawText(text, 80, 180 + (index * 80), '#ECECEC');
  });

  abortCanvasEvents();
  canvasEventAbortController = new AbortController();
  const { signal } = canvasEventAbortController;

  const getRelativePoint = (event) => {
    const rect = drawCanvas.getBoundingClientRect();
    const tmpX = event.pageX - (rect.left + window.scrollX);
    const tmpY = event.pageY - (rect.top + window.scrollY);
    return new MousePoint(tmpX, tmpY);
  };

  drawCanvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) {
      return;
    }
    inputGesture.addPoint(getRelativePoint(event));
  }, { signal });

  drawCanvas.addEventListener('mousemove', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted || event.buttons === 0) {
      return;
    }

    inputGesture.addPoint(getRelativePoint(event));
    if (inputGesture.isUpdateLine) {
      inputGesture.updateAction(option);

      canvasForOption.drawLine(
          inputGesture.newLineFrom.x,
          inputGesture.newLineFrom.y,
          inputGesture.newLineTo.x,
          inputGesture.newLineTo.y,
      );
    }
  }, { signal });

  drawCanvas.addEventListener('mouseup', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) {
      return;
    }
    const removeCanvas = document.getElementById(drawCanvas.id);
    if (removeCanvas) {
      document.body.removeChild(removeCanvas);
    }
    abortCanvasEvents();

    setGestureInputComponent(inputElement, inputGesture.gestureCommands.rawString);
    handleGestureChange(inputElement);
  }, { signal });
};

/**
 * ジェスチャ入力値と表示用テキストを更新する
 *
 * @param {HTMLInputElement} inputElement
 * @param {string} gestureText
 */
const setGestureInputComponent = (inputElement, gestureText) => {
  inputElement.value = gestureText;
  const viewElement = inputElement.parentElement?.querySelector('.views-gesture');
  if (!viewElement) {
    return;
  }
  if (gestureText) {
    renderCommandArrows(viewElement, gestureText);
    viewElement.setAttribute('aria-label', Command.replaceCommandToDisplay(gestureText));
  } else {
    viewElement.textContent = '\u00A0';
    viewElement.removeAttribute('aria-label');
  }
};

/**
 * ジェスチャ入力の変更を検証・保存する
 *
 * @param {HTMLInputElement} inputElement
 */
const handleGestureChange = (inputElement) => {
  const inputGestureForm = inputElement.value;
  const targetActionName = inputElement.getAttribute('id');
  const prevValue = inputElement.dataset.prevValue ?? '';

  if (!inputGestureForm.match(/^[RDLU]*$/)) {
    setGestureInputComponent(inputElement, prevValue);
    return;
  }

  const registeredAction = option.isGestureAlreadyExist(inputGestureForm);
  if (registeredAction !== false && registeredAction !== targetActionName) {
    const gestureLabel = lang.gesture[registeredAction][option.getLanguage()];
    if (!window.confirm('すでに「' + gestureLabel + '」に設定されています。入れ替えますか？')) {
      setGestureInputComponent(inputElement, prevValue);
      return;
    }

    const registeredInput = document.getElementById(registeredAction);
    if (registeredInput) {
      setGestureInputComponent(registeredInput, '');
    }
    option.setParam(registeredAction, '');
  }

  setGestureInputComponent(inputElement, inputGestureForm);
  hideElement(inputElement);

  option.setParam(targetActionName, inputGestureForm);
  saveOptions();
};

const registerEventForGesture = () => {
  document.querySelectorAll('.reset_gesture').forEach((buttonElement) => {
    buttonElement.addEventListener('click', (event) => {
      if (!event.isTrusted) {
        return;
      }
      const name = event.currentTarget.dataset.target;
      const targetInput = document.getElementById(name);
      if (!targetInput) {
        return;
      }
      targetInput.value = '';
      handleGestureChange(targetInput);
    });
  });

  document.querySelectorAll('.views-gesture').forEach((viewElement) => {
    viewElement.addEventListener('click', (event) => {
      if (!event.isTrusted) {
        return;
      }
      const inputElement = event.currentTarget.parentElement?.querySelector('.input_gesture');
      if (!inputElement) {
        return;
      }
      showElement(inputElement);
      inputElement.focus();
      createGestureInputComponent(inputElement);
    });
  });

  document.querySelectorAll('.input_gesture').forEach((inputElement) => {
    inputElement.addEventListener('blur', (event) => {
      const targetInput = event.currentTarget;
      const drawCanvasId = canvasForOption.getCanvasId();
      const removeCanvas = document.getElementById(drawCanvasId);
      if (removeCanvas) {
        document.body.removeChild(removeCanvas);
        abortCanvasEvents();
      }
      hideElement(targetInput);
    });

    inputElement.addEventListener('change', (event) => {
      if (!event.isTrusted) {
        return;
      }
      handleGestureChange(event.currentTarget);
    });

    inputElement.addEventListener('click', (event) => {
      if (!event.isTrusted) {
        return;
      }
      createGestureInputComponent(event.currentTarget);
    });
  });
};

const registerEventForAllReset = () => {
  const resetAllButton = document.getElementById('reset_all');
  if (!resetAllButton) {
    return;
  }
  resetAllButton.addEventListener('click', async (event) => {
    if (!event.isTrusted) {
      return;
    }
    const confirmOk = window.confirm(lang.confirmOptionReset[option.getLanguage()]);
    if (confirmOk) {
      await option.reset();

      reflectOptionSettingsOnScreen();
      reflectSelectedLanguageToScreen();
    }
  });
};

const setupColorWheel = () => {
  const colorInput = document.getElementById('color_code');
  if (colorInput) {
    colorInput.value = option.getColorCode();
  }
};

const saveOptions = () => {
  option.save();
};
