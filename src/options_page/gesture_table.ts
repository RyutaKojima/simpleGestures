import {renderCommandArrows} from '../js/app/command_arrow';
import Command from '../js/app/domains/Entities/Gestures/Command';
import {GESTURE_DEFINITIONS, GestureDefinition, LanguageCode} from '../js/app/gestures';
import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';
import {addTrustedEventListener, setElementDisplay} from './dom_utils';
import {GestureCanvasInput} from './gesture_canvas_input';
import {
  applyGestureFilter,
  clearRetainedGestureRows,
  retainGestureRow,
} from './gesture_filter';

export interface GestureTableEventParams {
  canvasInput: GestureCanvasInput;
  onSave: () => void;
  option: LibOption;
  signal: AbortSignal;
}

const createGestureTableRow = (def: GestureDefinition): HTMLTableRowElement => {
  const row = document.createElement('tr');
  row.dataset.gestureId = def.id;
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

/**
 * ジェスチャ設定テーブルの全行を描画する
 */
export const renderGestureTableRows = (): void => {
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

/**
 * ジェスチャ設定テーブルのラベルを選択言語に合わせて更新する
 */
export const updateGestureTableLabels = (language: LanguageCode): void => {
  document.querySelectorAll<HTMLInputElement>('input.input_gesture').forEach((target) => {
    const row = target.closest('tr');
    const headerCell = row?.querySelector('th');
    const gestureLabel = lang.gesture[target.id];
    if (headerCell && gestureLabel) {
      headerCell.textContent = gestureLabel[language];
    }
    const resetButton = row?.querySelector<HTMLButtonElement>('.reset_gesture');
    if (resetButton && gestureLabel) {
      const actionLabel = gestureLabel[language];
      resetButton.setAttribute(
        'aria-label',
        lang.resetGestureButton[language].replace('{action}', actionLabel),
      );
    }
  });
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
  viewElement.classList.toggle('is-assigned', Boolean(gestureText));
  if (gestureText) {
    renderCommandArrows(viewElement, gestureText);
    viewElement.setAttribute('aria-label', Command.replaceCommandToDisplay(gestureText));
  } else {
    viewElement.textContent = '\u00A0';
    viewElement.removeAttribute('aria-label');
  }
};

/**
 * 登録済みジェスチャ件数バッジを更新する
 */
export const updateAssignedGestureCount = (option: LibOption): void => {
  const countElement = document.getElementById('gesture_assigned_count');
  if (!countElement) {
    return;
  }
  const assignedCount = option.GESTURE_ID_LIST.filter(
    (key) => Boolean(option.getParam(key, '')),
  ).length;
  countElement.textContent = `${assignedCount} / ${option.GESTURE_ID_LIST.length}`;
};

/**
 * 保存済みジェスチャ設定をテーブル内の各入力要素に反映する
 */
export const reflectGestureSettingsOnScreen = (option: LibOption): void => {
  option.GESTURE_ID_LIST.forEach((key) => {
    const inputEl = document.getElementById(key) as HTMLInputElement | null;
    if (!inputEl || !inputEl.classList.contains('input_gesture')) {
      console.error(`ジェスチャ設定に必須なDOM要素が見つかりません, {${key}}`);
      return;
    }
    setGestureInputComponent(inputEl, option.getParam(key, ''));
    setElementDisplay(inputEl, 'none');
  });
  updateAssignedGestureCount(option);
  clearRetainedGestureRows();
  applyGestureFilter(option);
};

const retainVisibleGestureRow = (gestureId: string): void => {
  const row = document.getElementById(gestureId)?.closest('tr');
  if (row && !row.classList.contains('is-hidden')) {
    retainGestureRow(gestureId);
  }
};

const handleGestureChange = (
  option: LibOption,
  onSave: () => void,
  inputElement: HTMLInputElement,
): void => {
  const inputGestureForm = inputElement.value;
  const targetActionName = inputElement.id;
  const prevValue = inputElement.dataset.prevValue ?? '';

  if (!Command.isValidCommand(inputGestureForm)) {
    setGestureInputComponent(inputElement, prevValue);
    setElementDisplay(inputElement, 'none');
    return;
  }

  const registeredAction = option.isGestureAlreadyExist(inputGestureForm);
  if (registeredAction !== false && registeredAction !== targetActionName) {
    const currentLanguage = option.getLanguage();
    const gestureLabel = lang.gesture[registeredAction]?.[currentLanguage] ?? registeredAction;
    const message = lang.confirmGestureReplace[currentLanguage].replace('{action}', gestureLabel);
    if (!window.confirm(message)) {
      setGestureInputComponent(inputElement, prevValue);
      setElementDisplay(inputElement, 'none');
      return;
    }

    const registeredInput = document.getElementById(registeredAction) as HTMLInputElement | null;
    if (registeredInput) {
      setGestureInputComponent(registeredInput, '');
      registeredInput.dataset.prevValue = '';
    }
    retainVisibleGestureRow(registeredAction);
    option.setParam(registeredAction, '');
  }

  setGestureInputComponent(inputElement, inputGestureForm);
  inputElement.dataset.prevValue = inputGestureForm;
  setElementDisplay(inputElement, 'none');

  option.setParam(targetActionName, inputGestureForm);
  retainGestureRow(targetActionName);
  updateAssignedGestureCount(option);
  applyGestureFilter(option);
  onSave();
};

const openCanvasForInput = (
  params: GestureTableEventParams,
  inputElement: HTMLInputElement,
): void => {
  const {canvasInput, onSave, option} = params;
  canvasInput.open(inputElement, (gestureText) => {
    inputElement.value = gestureText;
    handleGestureChange(option, onSave, inputElement);
  });
};

const registerResetGestureEvents = (params: GestureTableEventParams): void => {
  const {onSave, option, signal} = params;
  document.querySelectorAll<HTMLButtonElement>('.reset_gesture').forEach((buttonElement) => {
    addTrustedEventListener(buttonElement, 'click', (event) => {
      const name = (event.currentTarget as HTMLButtonElement).dataset.target;
      const targetInput = name ? (document.getElementById(name) as HTMLInputElement | null) : null;
      if (!targetInput) {
        return;
      }
      targetInput.value = '';
      handleGestureChange(option, onSave, targetInput);
    }, signal);
  });
};

const registerViewGestureEvents = (params: GestureTableEventParams): void => {
  const {signal} = params;
  document.querySelectorAll<HTMLElement>('.views-gesture').forEach((viewElement) => {
    addTrustedEventListener(viewElement, 'click', (event) => {
      const target = event.currentTarget as HTMLElement;
      const inputEl = target.parentElement?.querySelector<HTMLInputElement>('.input_gesture');
      if (!inputEl) {
        return;
      }
      setElementDisplay(inputEl, '');
      inputEl.focus();
      openCanvasForInput(params, inputEl);
    }, signal);
  });
};

const registerInputGestureEvents = (params: GestureTableEventParams): void => {
  const {canvasInput, onSave, option, signal} = params;
  document.querySelectorAll<HTMLInputElement>('.input_gesture').forEach((inputElement) => {
    inputElement.addEventListener('blur', (event) => {
      const targetInput = event.currentTarget as HTMLInputElement;
      canvasInput.close();
      setElementDisplay(targetInput, 'none');
    }, {signal});
    addTrustedEventListener(inputElement, 'change', (event) => {
      handleGestureChange(option, onSave, event.currentTarget as HTMLInputElement);
    }, signal);
    addTrustedEventListener(inputElement, 'click', (event) => {
      openCanvasForInput(params, event.currentTarget as HTMLInputElement);
    }, signal);
  });
};

/**
 * ジェスチャ設定テーブルに関連する各種イベントを登録する
 */
export const registerGestureTableEvents = (params: GestureTableEventParams): void => {
  registerResetGestureEvents(params);
  registerViewGestureEvents(params);
  registerInputGestureEvents(params);
};
