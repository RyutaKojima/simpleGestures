import {renderCommandArrows} from '../js/app/command_arrow';
import TrailCanvas from '../js/app/content/trail_canvas';
import Command from '../js/app/domains/Entities/Gestures/Command';
import InputGesture from '../js/app/domains/Entities/InputGesture';
import MousePoint from '../js/app/domains/ValueObjects/MousePoint';
import {GESTURE_DEFINITIONS, GestureDefinition} from '../js/app/gestures';
import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';

export interface OptionsPageController {
  dispose: () => void;
}

interface OptionsPageState {
  abortController: AbortController;
  canvasEventAbortController: AbortController | null;
  canvasForOption: TrailCanvas;
  currentlySetColorClass: string;
  inputGesture: InputGesture;
  option: LibOption;
}

const onReady = (callback: () => void, signal: AbortSignal): void => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', callback, {once: true, signal});
  } else {
    callback();
  }
};

const setElementDisplay = (element: HTMLElement | null, display: string): void => {
  if (element) {
    element.style.display = display;
  }
};

const saveOptions = (state: OptionsPageState): void => {
  void state.option.save().catch(console.error);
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

const reflectOptionSettingsOnScreen = (state: OptionsPageState): void => {
  const {option} = state;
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
    setElementDisplay(inputEl, 'none');
  });
};

const reflectActiveTabToScreen = (state: OptionsPageState, target: HTMLElement): void => {
  const showBodyId = target.dataset.showBody;
  const setColorClass = target.dataset.setColor;

  document.querySelectorAll<HTMLElement>('.tabBody').forEach((el) => {
    setElementDisplay(el, 'none');
  });
  if (showBodyId) {
    setElementDisplay(document.getElementById(showBodyId), '');
  }

  const activeTabClass = 'is-active';
  document.querySelectorAll<HTMLElement>('.tabs li').forEach((el) => {
    el.classList.remove(activeTabClass);
  });
  target.closest('li')?.classList.add(activeTabClass);

  const switchDomList = document.querySelectorAll<HTMLElement>('.js-switch-color');
  const allChangeableTabs = document.querySelectorAll<HTMLElement>('.changeTab');
  if (state.currentlySetColorClass) {
    switchDomList.forEach((el) => el.classList.remove(state.currentlySetColorClass));
    allChangeableTabs.forEach((el) => el.classList.remove(state.currentlySetColorClass));
  }
  if (setColorClass) {
    switchDomList.forEach((el) => el.classList.add(setColorClass));
    target.classList.add(setColorClass);
  }
  state.currentlySetColorClass = setColorClass ?? '';
};

const initializeAndRegisterEventForTab = (state: OptionsPageState): void => {
  const {signal} = state.abortController;
  document.querySelectorAll<HTMLElement>('.changeTab').forEach((tabElement) => {
    tabElement.addEventListener('click', (event) => {
      if (!event.isTrusted) {
        return;
      }
      reflectActiveTabToScreen(state, event.currentTarget as HTMLElement);
    }, {signal});
  });

  const defaultActiveTab = document.querySelector<HTMLElement>('#tab_btn2.changeTab');
  if (defaultActiveTab) {
    reflectActiveTabToScreen(state, defaultActiveTab);
  }
};

const reflectSelectedLanguageToScreen = (state: OptionsPageState): void => {
  const langEnList = document.querySelectorAll<HTMLElement>('.class_English');
  const langJaList = document.querySelectorAll<HTMLElement>('.class_Japanese');
  const currentLanguage = state.option.getLanguage();
  const enDisplay = currentLanguage === 'Japanese' ? 'none' : '';
  const jaDisplay = currentLanguage === 'Japanese' ? '' : 'none';

  langEnList.forEach((el) => setElementDisplay(el, enDisplay));
  langJaList.forEach((el) => setElementDisplay(el, jaDisplay));

  document.querySelectorAll<HTMLInputElement>('input.input_gesture').forEach((target) => {
    const headerCell = target.closest('tr')?.querySelector('th');
    const gestureLabel = lang.gesture[target.id];
    if (headerCell && gestureLabel) {
      headerCell.textContent = gestureLabel[currentLanguage];
    }
  });
};

const abortCanvasEvents = (state: OptionsPageState): void => {
  if (state.canvasEventAbortController) {
    state.canvasEventAbortController.abort();
    state.canvasEventAbortController = null;
  }
};

const handleGestureChange = (state: OptionsPageState, inputElement: HTMLInputElement): void => {
  const inputGestureForm = inputElement.value;
  const targetActionName = inputElement.id;
  const prevValue = inputElement.dataset.prevValue ?? '';

  if (!/^[RDLU]*$/.test(inputGestureForm)) {
    setGestureInputComponent(inputElement, prevValue);
    return;
  }

  const registeredAction = state.option.isGestureAlreadyExist(inputGestureForm);
  if (registeredAction !== false && registeredAction !== targetActionName) {
    const currentLanguage = state.option.getLanguage();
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
    state.option.setParam(registeredAction, '');
  }

  setGestureInputComponent(inputElement, inputGestureForm);
  setElementDisplay(inputElement, 'none');

  state.option.setParam(targetActionName, inputGestureForm);
  saveOptions(state);
};

const drawCanvasGuide = (
  state: OptionsPageState,
  drawCanvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): void => {
  state.canvasForOption.clearCanvas();
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
  ctx.globalAlpha = 1.0;

  lang.drawGesturePrompt[state.option.getLanguage()].forEach((text, index) => {
    state.canvasForOption.drawText(text, 80, 180 + index * 80, '#ECECEC');
  });
};

const getRelativeCanvasPoint = (drawCanvas: HTMLCanvasElement, event: MouseEvent): MousePoint => {
  const rect = drawCanvas.getBoundingClientRect();
  return new MousePoint(
    event.pageX - (rect.left + window.scrollX),
    event.pageY - (rect.top + window.scrollY),
  );
};

const bindCanvasGestureEvents = (
  state: OptionsPageState,
  drawCanvas: HTMLCanvasElement,
  inputElement: HTMLInputElement,
): void => {
  abortCanvasEvents(state);
  state.canvasEventAbortController = new AbortController();
  const {signal} = state.canvasEventAbortController;

  drawCanvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) {
      return;
    }
    state.inputGesture.addPoint(getRelativeCanvasPoint(drawCanvas, event));
  }, {signal});

  drawCanvas.addEventListener('mousemove', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted || event.buttons === 0) {
      return;
    }
    state.inputGesture.addPoint(getRelativeCanvasPoint(drawCanvas, event));
    if (state.inputGesture.isUpdateLine) {
      state.inputGesture.updateAction(state.option);
      state.canvasForOption.drawLine(
        state.inputGesture.newLineFrom.x,
        state.inputGesture.newLineFrom.y,
        state.inputGesture.newLineTo.x,
        state.inputGesture.newLineTo.y,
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
    abortCanvasEvents(state);
    setGestureInputComponent(inputElement, state.inputGesture.gestureCommands.rawString);
    handleGestureChange(state, inputElement);
  }, {signal});
};

const createGestureInputComponent = (
  state: OptionsPageState,
  inputElement: HTMLInputElement,
): void => {
  const ctx = state.canvasForOption.getContext2d();
  if (!ctx) {
    return;
  }

  const drawCanvas = state.canvasForOption.getCanvas();
  document.body.appendChild(drawCanvas);
  inputElement.dataset.prevValue = inputElement.value;
  state.inputGesture.clear();
  drawCanvasGuide(state, drawCanvas, ctx);
  bindCanvasGestureEvents(state, drawCanvas, inputElement);
};

const registerResetGestureEvents = (state: OptionsPageState, signal: AbortSignal): void => {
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
      handleGestureChange(state, targetInput);
    }, {signal});
  });
};

const registerViewGestureEvents = (state: OptionsPageState, signal: AbortSignal): void => {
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
      setElementDisplay(inputEl, '');
      inputEl.focus();
      createGestureInputComponent(state, inputEl);
    }, {signal});
  });
};

const registerInputGestureEvents = (state: OptionsPageState, signal: AbortSignal): void => {
  document.querySelectorAll<HTMLInputElement>('.input_gesture').forEach((inputElement) => {
    inputElement.addEventListener('blur', (event) => {
      const targetInput = event.currentTarget as HTMLInputElement;
      const removeCanvas = document.getElementById(state.canvasForOption.getCanvasId());
      if (removeCanvas) {
        document.body.removeChild(removeCanvas);
        abortCanvasEvents(state);
      }
      setElementDisplay(targetInput, 'none');
    }, {signal});
    inputElement.addEventListener('change', (event) => {
      if (event.isTrusted) {
        handleGestureChange(state, event.currentTarget as HTMLInputElement);
      }
    }, {signal});
    inputElement.addEventListener('click', (event) => {
      if (event.isTrusted) {
        createGestureInputComponent(state, event.currentTarget as HTMLInputElement);
      }
    }, {signal});
  });
};

const registerEventForGesture = (state: OptionsPageState): void => {
  const {signal} = state.abortController;
  registerResetGestureEvents(state, signal);
  registerViewGestureEvents(state, signal);
  registerInputGestureEvents(state, signal);
};

const registerGeneralOptionEvents = (state: OptionsPageState): void => {
  const {signal} = state.abortController;
  state.option.OPTION_ID_LIST.forEach((idName) => {
    const element = document.getElementById(idName) as HTMLInputElement | null;
    if (!element) {
      return;
    }
    element.addEventListener('change', (event) => {
      if (event.isTrusted) {
        state.option.setParam(idName, (event.currentTarget as HTMLInputElement).value);
        saveOptions(state);
      }
    }, {signal});
  });

  ['enabled', 'command_text_on', 'action_text_on', 'trail_on'].forEach((idName) => {
    const element = document.getElementById(idName) as HTMLInputElement | null;
    if (!element) {
      return;
    }
    element.addEventListener('change', (event) => {
      if (event.isTrusted) {
        state.option.setParam(idName, (event.currentTarget as HTMLInputElement).checked);
        saveOptions(state);
      }
    }, {signal});
  });

  document.querySelectorAll<HTMLInputElement>('input[name="language"]').forEach((element) => {
    element.addEventListener('change', (event) => {
      if (!event.isTrusted) {
        return;
      }
      const value = (event.currentTarget as HTMLInputElement).getAttribute('value');
      state.option.setParam('language', value);
      saveOptions(state);
      reflectSelectedLanguageToScreen(state);
    }, {signal});
  });
};

const handleAllReset = async (state: OptionsPageState, event: Event): Promise<void> => {
  if (!event.isTrusted) {
    return;
  }
  if (window.confirm(lang.confirmOptionReset[state.option.getLanguage()])) {
    await state.option.reset();
    reflectOptionSettingsOnScreen(state);
    reflectSelectedLanguageToScreen(state);
  }
};

const registerEventForAllReset = (state: OptionsPageState): void => {
  const resetAllButton = document.getElementById('reset_all');
  if (!resetAllButton) {
    return;
  }
  resetAllButton.addEventListener('click', (event) => {
    void handleAllReset(state, event).catch(console.error);
  }, {signal: state.abortController.signal});
};

export const initOptionsPage = async (): Promise<OptionsPageController> => {
  const abortController = new AbortController();
  const state: OptionsPageState = {
    abortController,
    canvasEventAbortController: null,
    canvasForOption: new TrailCanvas('gestureOptionCanvas', '10002'),
    currentlySetColorClass: '',
    inputGesture: new InputGesture(),
    option: new LibOption(),
  };
  const {signal} = abortController;

  document.addEventListener('contextmenu', (event) => {
    if (event.isTrusted) {
      event.preventDefault();
    }
  }, {signal});

  await state.option.load();
  state.canvasForOption.setCanvasSize(500, 500);

  onReady(() => {
    renderGestureTableRows();
    initializeAndRegisterEventForTab(state);
    reflectSelectedLanguageToScreen(state);
    reflectOptionSettingsOnScreen(state);
    setCanvasStyle(state.canvasForOption);
    registerGeneralOptionEvents(state);
    registerEventForGesture(state);
    registerEventForAllReset(state);
  }, signal);

  return {
    dispose: () => {
      abortController.abort();
      abortCanvasEvents(state);
    },
  };
};
