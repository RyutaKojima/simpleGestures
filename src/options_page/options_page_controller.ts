import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';
import {createGestureCanvasInput, GestureCanvasInput} from './gesture_canvas_input';
import {
  reflectGestureSettingsOnScreen,
  registerGestureTableEvents,
  renderGestureTableRows,
  updateGestureTableLabels,
} from './gesture_table';

export interface OptionsPageController {
  dispose: () => void;
}

interface OptionsPageState {
  abortController: AbortController;
  canvasInput: GestureCanvasInput;
  currentlySetColorClass: string;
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

  updateGestureTableLabels(currentLanguage);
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
  const option = new LibOption();
  const state: OptionsPageState = {
    abortController,
    canvasInput: createGestureCanvasInput(option),
    currentlySetColorClass: '',
    option,
  };
  const {signal} = abortController;

  document.addEventListener('contextmenu', (event) => {
    if (event.isTrusted) {
      event.preventDefault();
    }
  }, {signal});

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
  }, signal);

  return {
    dispose: () => {
      abortController.abort();
      state.canvasInput.dispose();
    },
  };
};
