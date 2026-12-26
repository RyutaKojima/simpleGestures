import {renderCommandArrows} from '../js/app/command_arrow';
import TrailCanvas from '../js/app/content/trail_canvas';
import Command from '../js/app/domains/Entities/Gestures/Command';
import InputGesture from '../js/app/domains/Entities/InputGesture';
import MousePoint from '../js/app/domains/ValueObjects/MousePoint';
import {GESTURE_DEFINITIONS, GestureDefinition} from '../js/app/gestures';
import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';

const inputGesture = new InputGesture();
const option = new LibOption();
const canvasForOption = new TrailCanvas('gestureOptionCanvas', '10002');
let canvasEventAbortController: AbortController | null = null;
let currentlySetColorClass = '';

const onReady = (callback: () => void): void => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', callback, {once: true});
  } else {
    callback();
  }
};

const showElement = (element: HTMLElement | null): void => {
  if (element) {
    element.style.display = '';
  }
};

const hideElement = (element: HTMLElement | null): void => {
  if (element) {
    element.style.display = 'none';
  }
};

const saveOptions = (): void => {
  option.save();
};

const createGestureTableRow = (def: GestureDefinition): HTMLTableRowElement => {
  const row = document.createElement('tr');
  const headerCell = document.createElement('th');
  headerCell.textContent = def.id;

  const dataCell = document.createElement('td');
  const viewSpan = document.createElement('span');
  viewSpan.className = 'views-gesture';

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'input is-small input_gesture';
  input.id = def.id;

  const resetButton = document.createElement('button');
  resetButton.type = 'button';
  resetButton.className = 'button is-small is-text reset_gesture';
  resetButton.dataset.target = def.id;

  const deleteIcon = document.createElement('span');
  deleteIcon.className = 'delete';
  deleteIcon.setAttribute('aria-hidden', 'true');
  resetButton.appendChild(deleteIcon);

  dataCell.append(viewSpan, input, resetButton);
  row.append(headerCell, dataCell);
  return row;
};

const renderGestureTableRows = (): void => {
  const tableBody = document.getElementById('gesture_table_body');
  if (!tableBody) {
    return;
  }
  const fragment = document.createDocumentFragment();
  GESTURE_DEFINITIONS.forEach((def) => {
    fragment.appendChild(createGestureTableRow(def));
  });
  tableBody.replaceChildren(fragment);
};

const setCanvasStyle = (canvas: TrailCanvas): void => {
  canvas.setLineStyle('#000000', 1);
  const ctx = canvas.getContext2d();
  if (!ctx) {
    return;
  }
  ctx.font = 'bold 30px \'Arial\'';
  ctx.textBaseline = 'top';
};

const setGestureInputComponent = (
  inputElement: HTMLInputElement,
  gestureText: string,
): void => {
  inputElement.value = gestureText;
  const viewElement = inputElement.parentElement?.querySelector<HTMLElement>('.views-gesture');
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

const reflectOptionSettingsOnScreen = (): void => {
  const checkValues: Record<string, boolean> = {
    action_text_on: option.isActionTextOn(),
    command_text_on: option.isCommandTextOn(),
    enabled: option.getEnabled(),
    trail_on: option.isTrailOn(),
  };
  const radioValues: Record<string, string> = {
    language: option.getLanguage(),
  };
  const textValues: Record<string, string> = {
    color_code: option.getColorCode(),
    line_width: String(option.getLineWidth()),
  };

  Object.entries(textValues).forEach(([key, value]) => {
    const inputEl = document.getElementById(key) as HTMLInputElement | null;
    if (inputEl) {
      inputEl.value = value;
    }
  });
  Object.entries(checkValues).forEach(([key, checked]) => {
    const checkboxEl = document.getElementById(key) as HTMLInputElement | null;
    if (checkboxEl) {
      checkboxEl.checked = checked;
    }
  });
  Object.entries(radioValues).forEach(([key, value]) => {
    document.querySelectorAll<HTMLInputElement>(`input[name="${key}"]`).forEach((radioEl) => {
      if (radioEl.value === value) {
        radioEl.checked = true;
      }
    });
  });

  option.GESTURE_ID_LIST.forEach((key) => {
    const inputEl = document.getElementById(key) as HTMLInputElement | null;
    if (!inputEl || !inputEl.classList.contains('input_gesture')) {
      console.error('ジェスチャ設定に必須なDOM要素が見つかりません, {' + key + '}');
      return;
    }
    setGestureInputComponent(inputEl, option.getParam(key, '') as string);
    hideElement(inputEl);
  });
};

const reflectActiveTabToScreen = (target: HTMLElement): void => {
  const showBodyId = target.dataset.showBody;
  const setColorClass = target.dataset.setColor;

  document.querySelectorAll<HTMLElement>('.tabBody').forEach(hideElement);
  if (showBodyId) {
    showElement(document.getElementById(showBodyId));
  }

  const activeTabClass = 'is-active';
  document.querySelectorAll<HTMLElement>('.tabs li').forEach((el) => {
    el.classList.remove(activeTabClass);
  });
  target.closest('li')?.classList.add(activeTabClass);

  const switchDomList = document.querySelectorAll<HTMLElement>('.js-switch-color');
  const allChangeableTabs = document.querySelectorAll<HTMLElement>('.changeTab');
  if (currentlySetColorClass) {
    switchDomList.forEach((el) => el.classList.remove(currentlySetColorClass));
    allChangeableTabs.forEach((el) => el.classList.remove(currentlySetColorClass));
  }
  if (setColorClass) {
    switchDomList.forEach((el) => el.classList.add(setColorClass));
    target.classList.add(setColorClass);
  }
  currentlySetColorClass = setColorClass ?? '';
};

const initializeAndRegisterEventForTab = (): void => {
  document.querySelectorAll<HTMLElement>('.changeTab').forEach((tabElement) => {
    tabElement.addEventListener('click', (event) => {
      if (!event.isTrusted) {
        return;
      }
      reflectActiveTabToScreen(event.currentTarget as HTMLElement);
    });
  });

  const defaultActiveTab = document.querySelector<HTMLElement>('#tab_btn2.changeTab');
  if (defaultActiveTab) {
    reflectActiveTabToScreen(defaultActiveTab);
  }
};

const reflectSelectedLanguageToScreen = (): void => {
  const langEnList = document.querySelectorAll<HTMLElement>('.class_English');
  const langJaList = document.querySelectorAll<HTMLElement>('.class_Japanese');
  const currentLanguage = option.getLanguage();

  if (currentLanguage === 'Japanese') {
    langEnList.forEach(hideElement);
    langJaList.forEach(showElement);
  } else {
    langEnList.forEach(showElement);
    langJaList.forEach(hideElement);
  }

  document.querySelectorAll<HTMLInputElement>('input.input_gesture').forEach((target) => {
    const headerCell = target.closest('tr')?.querySelector('th');
    const gestureLabel = lang.gesture[target.id];
    if (headerCell && gestureLabel) {
      headerCell.textContent = gestureLabel[currentLanguage];
    }
  });
};

const abortCanvasEvents = (): void => {
  if (canvasEventAbortController) {
    canvasEventAbortController.abort();
    canvasEventAbortController = null;
  }
};

const handleGestureChange = (inputElement: HTMLInputElement): void => {
  const inputGestureForm = inputElement.value;
  const targetActionName = inputElement.id;
  const prevValue = inputElement.dataset.prevValue ?? '';

  if (!/^[RDLU]*$/.test(inputGestureForm)) {
    setGestureInputComponent(inputElement, prevValue);
    return;
  }

  const registeredAction = option.isGestureAlreadyExist(inputGestureForm);
  if (registeredAction !== false && registeredAction !== targetActionName) {
    const currentLanguage = option.getLanguage();
    const gestureLabel = lang.gesture[registeredAction][currentLanguage];
    const message = lang.confirmGestureReplace[currentLanguage].replace('{action}', gestureLabel);
    if (!window.confirm(message)) {
      setGestureInputComponent(inputElement, prevValue);
      return;
    }

    const registeredInput = document.getElementById(registeredAction) as HTMLInputElement | null;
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

const drawCanvasGuide = (drawCanvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void => {
  canvasForOption.clearCanvas();
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
  ctx.globalAlpha = 1.0;

  lang.drawGesturePrompt[option.getLanguage()].forEach((text, index) => {
    canvasForOption.drawText(text, 80, 180 + index * 80, '#ECECEC');
  });
};

const bindCanvasGestureEvents = (
  drawCanvas: HTMLCanvasElement,
  inputElement: HTMLInputElement,
): void => {
  abortCanvasEvents();
  canvasEventAbortController = new AbortController();
  const {signal} = canvasEventAbortController;

  const getRelativePoint = (event: MouseEvent): MousePoint => {
    const rect = drawCanvas.getBoundingClientRect();
    return new MousePoint(
      event.pageX - (rect.left + window.scrollX),
      event.pageY - (rect.top + window.scrollY),
    );
  };

  drawCanvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) {
      return;
    }
    inputGesture.addPoint(getRelativePoint(event));
  }, {signal});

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
  }, {signal});

  drawCanvas.addEventListener('mouseup', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) {
      return;
    }
    document.getElementById(drawCanvas.id)?.remove();
    abortCanvasEvents();
    setGestureInputComponent(inputElement, inputGesture.gestureCommands.rawString);
    handleGestureChange(inputElement);
  }, {signal});
};

const createGestureInputComponent = (inputElement: HTMLInputElement): void => {
  const drawCanvas = canvasForOption.getCanvas();
  const ctx = canvasForOption.getContext2d();
  if (!drawCanvas || !ctx) {
    return;
  }

  document.body.appendChild(drawCanvas);
  inputElement.dataset.prevValue = inputElement.value;
  inputGesture.clear();
  drawCanvasGuide(drawCanvas, ctx);
  bindCanvasGestureEvents(drawCanvas, inputElement);
};

const registerEventForGesture = (): void => {
  document.querySelectorAll<HTMLButtonElement>('.reset_gesture').forEach((buttonElement) => {
    buttonElement.addEventListener('click', (event) => {
      if (!event.isTrusted) {
        return;
      }
      const name = (event.currentTarget as HTMLButtonElement).dataset.target;
      const targetInput = name ? (document.getElementById(name) as HTMLInputElement | null) : null;
      if (!targetInput) {
        return;
      }
      targetInput.value = '';
      handleGestureChange(targetInput);
    });
  });

  document.querySelectorAll<HTMLElement>('.views-gesture').forEach((viewElement) => {
    viewElement.addEventListener('click', (event) => {
      if (!event.isTrusted) {
        return;
      }
      const target = event.currentTarget as HTMLElement;
      const inputEl = target.parentElement?.querySelector<HTMLInputElement>('.input_gesture');
      if (!inputEl) {
        return;
      }
      showElement(inputEl);
      inputEl.focus();
      createGestureInputComponent(inputEl);
    });
  });

  document.querySelectorAll<HTMLInputElement>('.input_gesture').forEach((inputElement) => {
    inputElement.addEventListener('blur', (event) => {
      const targetInput = event.currentTarget as HTMLInputElement;
      const drawCanvasId = canvasForOption.getCanvasId();
      const removeCanvas = drawCanvasId ? document.getElementById(drawCanvasId) : null;
      if (removeCanvas) {
        document.body.removeChild(removeCanvas);
        abortCanvasEvents();
      }
      hideElement(targetInput);
    });
    inputElement.addEventListener('change', (event) => {
      if (event.isTrusted) {
        handleGestureChange(event.currentTarget as HTMLInputElement);
      }
    });
    inputElement.addEventListener('click', (event) => {
      if (event.isTrusted) {
        createGestureInputComponent(event.currentTarget as HTMLInputElement);
      }
    });
  });
};

const registerGeneralOptionEvents = (): void => {
  option.OPTION_ID_LIST.forEach((idName) => {
    const element = document.getElementById(idName) as HTMLInputElement | null;
    if (!element) {
      return;
    }
    element.addEventListener('change', (event) => {
      if (event.isTrusted) {
        option.setParam(idName, (event.currentTarget as HTMLInputElement).value);
        saveOptions();
      }
    });
  });

  ['enabled', 'command_text_on', 'action_text_on', 'trail_on'].forEach((idName) => {
    const element = document.getElementById(idName) as HTMLInputElement | null;
    if (!element) {
      return;
    }
    element.addEventListener('change', (event) => {
      if (event.isTrusted) {
        option.setParam(idName, (event.currentTarget as HTMLInputElement).checked);
        saveOptions();
      }
    });
  });

  document.querySelectorAll<HTMLInputElement>('input[name="language"]').forEach((element) => {
    element.addEventListener('change', (event) => {
      if (!event.isTrusted) {
        return;
      }
      const value = (event.currentTarget as HTMLInputElement).getAttribute('value');
      option.setParam('language', value);
      saveOptions();
      reflectSelectedLanguageToScreen();
    });
  });
};

const registerEventForAllReset = (): void => {
  const resetAllButton = document.getElementById('reset_all');
  if (!resetAllButton) {
    return;
  }
  resetAllButton.addEventListener('click', async (event) => {
    if (!event.isTrusted) {
      return;
    }
    if (window.confirm(lang.confirmOptionReset[option.getLanguage()])) {
      await option.reset();
      reflectOptionSettingsOnScreen();
      reflectSelectedLanguageToScreen();
    }
  });
};

const setupColorWheel = (): void => {
  const colorInput = document.getElementById('color_code') as HTMLInputElement | null;
  if (colorInput) {
    colorInput.value = option.getColorCode();
  }
};

document.addEventListener('contextmenu', (event) => {
  if (event.isTrusted) {
    event.preventDefault();
  }
});

(async () => {
  await option.load();
  canvasForOption.setCanvasSize(500, 500);

  onReady(() => {
    renderGestureTableRows();
    initializeAndRegisterEventForTab();
    reflectSelectedLanguageToScreen();
    reflectOptionSettingsOnScreen();
    setCanvasStyle(canvasForOption);
    registerGeneralOptionEvents();
    registerEventForGesture();
    registerEventForAllReset();
    setupColorWheel();
  });
})();
