import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';
import {addTrustedEventListener, setElementDisplay} from './dom_utils';
import {createGestureCanvasInput, GestureCanvasInput} from './gesture_canvas_input';
import {
  reflectGestureSettingsOnScreen,
  registerGestureTableEvents,
  renderGestureTableRows,
  updateGestureTableLabels,
} from './gesture_table';
import {registerOptionsIoEvents} from './options_io';

export interface OptionsPageController {
  dispose: () => void;
}

interface OptionsPageState {
  abortController: AbortController;
  canvasInput: GestureCanvasInput;
  currentlySetColorClass: string;
  option: LibOption;
}

const CHECKBOX_OPTION_IDS = [
  'enabled',
  'command_text_on',
  'action_text_on',
  'trail_on',
] as const;

const onReady = (callback: () => void, signal: AbortSignal): void => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', callback, {once: true, signal});
  } else {
    callback();
  }
};

const saveOptions = (state: OptionsPageState): void => {
  void state.option.save().catch(console.error);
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
    gesture_distance: String(option.getGestureDistance()),
    line_width: String(option.getLineWidth()),
  };

  Object.entries(textValues).forEach(([key, value]) => {
    const inputEl = document.getElementById(key) as HTMLInputElement | null;
    if (inputEl) {
      inputEl.value = value;
    }
  });
  const disabledDomainsEl = document.getElementById(
    'disabled_domains',
  ) as HTMLTextAreaElement | null;
  if (disabledDomainsEl) {
    disabledDomainsEl.value = option.getDisabledDomains().join('\n');
  }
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

  reflectGestureSettingsOnScreen(option);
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
  allChangeableTabs.forEach((el) => el.setAttribute('aria-selected', 'false'));
  target.setAttribute('aria-selected', 'true');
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
    addTrustedEventListener(tabElement, 'click', (event) => {
      reflectActiveTabToScreen(state, event.currentTarget as HTMLElement);
    }, signal);
    addTrustedEventListener(tabElement, 'keydown', (event) => {
      const keyboardEvent = event as KeyboardEvent;
      if (keyboardEvent.key === 'Enter' || keyboardEvent.key === ' ') {
        keyboardEvent.preventDefault();
        reflectActiveTabToScreen(state, event.currentTarget as HTMLElement);
      }
    }, signal);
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

  updateGestureTableLabels(currentLanguage);
};

interface NumberOptionRule {
  getValue: (option: LibOption) => number;
  helpId: string;
  max: number;
  min: number;
}

const NUMBER_OPTION_RULES: Readonly<Record<string, NumberOptionRule>> = {
  gesture_distance: {
    getValue: (option) => option.getGestureDistance(),
    helpId: 'gesture_distance_help',
    max: 100,
    min: 5,
  },
  line_width: {
    getValue: (option) => option.getLineWidth(),
    helpId: 'line_width_help',
    max: 50,
    min: 1,
  },
};

const isValidIntegerInRange = (rawValue: string, min: number, max: number): boolean => {
  const trimmed = rawValue.trim();
  if (!/^\d+$/.test(trimmed)) {
    return false;
  }
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max;
};

const syncNumberOptionValidation = (
  input: HTMLInputElement,
  helpId: string,
  isValid: boolean,
  value: number,
): void => {
  const helpElement = document.getElementById(helpId);
  input.classList.toggle('is-danger', !isValid);
  helpElement?.classList.toggle('is-danger', !isValid);
  if (isValid) {
    input.removeAttribute('aria-invalid');
  } else {
    input.setAttribute('aria-invalid', 'true');
  }
  input.value = String(value);
};

const bindInputChangeEvent = (
  state: OptionsPageState,
  idName: string,
  readValue: (input: HTMLInputElement) => unknown,
): void => {
  const element = document.getElementById(idName) as HTMLInputElement | null;
  if (!element) {
    return;
  }
  addTrustedEventListener(element, 'change', (event) => {
    const input = event.currentTarget as HTMLInputElement;
    const rawValue = readValue(input);
    const rule = Object.prototype.hasOwnProperty.call(NUMBER_OPTION_RULES, idName)
      ? NUMBER_OPTION_RULES[idName]
      : undefined;
    if (rule && !isValidIntegerInRange(String(rawValue), rule.min, rule.max)) {
      syncNumberOptionValidation(input, rule.helpId, false, rule.getValue(state.option));
      return;
    }
    state.option.setParam(idName, rawValue);
    if (rule) {
      syncNumberOptionValidation(input, rule.helpId, true, rule.getValue(state.option));
    }
    saveOptions(state);
  }, state.abortController.signal);
};

const registerDisabledDomainsEvent = (state: OptionsPageState): void => {
  const textarea = document.getElementById('disabled_domains') as HTMLTextAreaElement | null;
  if (!textarea) {
    return;
  }
  addTrustedEventListener(textarea, 'change', (event) => {
    const target = event.currentTarget as HTMLTextAreaElement;
    state.option.setParam('disabled_domains', target.value);
    target.value = state.option.getDisabledDomains().join('\n');
    saveOptions(state);
  }, state.abortController.signal);
};

const registerGeneralOptionEvents = (state: OptionsPageState): void => {
  const {signal} = state.abortController;
  state.option.OPTION_ID_LIST.forEach((idName) => {
    bindInputChangeEvent(state, idName, (input) => input.value);
  });

  CHECKBOX_OPTION_IDS.forEach((idName) => {
    bindInputChangeEvent(state, idName, (input) => input.checked);
  });

  registerDisabledDomainsEvent(state);

  document.querySelectorAll<HTMLInputElement>('input[name="language"]').forEach((element) => {
    addTrustedEventListener(element, 'change', (event) => {
      const {value} = event.currentTarget as HTMLInputElement;
      state.option.setParam('language', value);
      saveOptions(state);
      reflectSelectedLanguageToScreen(state);
    }, signal);
  });
};

const handleAllReset = async (state: OptionsPageState): Promise<void> => {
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
  addTrustedEventListener(resetAllButton, 'click', () => {
    void handleAllReset(state).catch(console.error);
  }, state.abortController.signal);
};

export const initOptionsPage = async (): Promise<OptionsPageController> => {
  const abortController = new AbortController();
  const option = new LibOption();
  const state: OptionsPageState = {
    abortController,
    canvasInput: createGestureCanvasInput(option),
    currentlySetColorClass: '',
    option,
  };
  const {signal} = abortController;

  addTrustedEventListener(document, 'contextmenu', (event) => {
    event.preventDefault();
  }, signal);

  await state.option.load();

  onReady(() => {
    renderGestureTableRows();
    initializeAndRegisterEventForTab(state);
    reflectSelectedLanguageToScreen(state);
    reflectOptionSettingsOnScreen(state);
    state.canvasInput.initStyle();
    registerGeneralOptionEvents(state);
    registerGestureTableEvents({
      canvasInput: state.canvasInput,
      onSave: () => saveOptions(state),
      option: state.option,
      signal,
    });
    registerEventForAllReset(state);
    registerOptionsIoEvents({
      onImported: () => {
        reflectOptionSettingsOnScreen(state);
        reflectSelectedLanguageToScreen(state);
      },
      option: state.option,
      signal,
    });
  }, signal);

  return {
    dispose: () => {
      abortController.abort();
      state.canvasInput.dispose();
    },
  };
};
