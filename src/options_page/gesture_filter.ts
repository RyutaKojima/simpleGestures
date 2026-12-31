import Command from '../js/app/domains/Entities/Gestures/Command';
import {GESTURE_DEFINITIONS, GestureDefinition, LanguageCode} from '../js/app/gestures';
import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';
import {addTrustedEventListener} from './dom_utils';

export type GestureFilterStatus = 'all' | 'assigned' | 'unassigned';

export interface GestureFilterCriteria {
  query: string;
  status: GestureFilterStatus;
}

export interface GestureFilterEventParams {
  option: LibOption;
  signal: AbortSignal;
}

const GESTURE_DEFINITION_MAP: ReadonlyMap<string, GestureDefinition> = new Map(
  GESTURE_DEFINITIONS.map((def) => [def.id, def]),
);

const isGestureFilterStatus = (value: string): value is GestureFilterStatus =>
  value === 'all' || value === 'assigned' || value === 'unassigned';

/**
 * 指定されたジェスチャ定義と登録コマンドがフィルタ条件に一致するか判定する
 */
export const matchesGestureFilter = (
  def: GestureDefinition,
  command: string,
  criteria: GestureFilterCriteria,
): boolean => {
  const isAssigned = Boolean(command);
  if (criteria.status === 'assigned' && !isAssigned) {
    return false;
  }
  if (criteria.status === 'unassigned' && isAssigned) {
    return false;
  }

  const normalizedQuery = criteria.query.trim().toLowerCase();
  if (!normalizedQuery) {
    return true;
  }

  if (
    def.label.English.toLowerCase().includes(normalizedQuery)
    || def.label.Japanese.toLowerCase().includes(normalizedQuery)
  ) {
    return true;
  }

  if (!command) {
    return false;
  }

  return (
    command.toLowerCase().includes(normalizedQuery)
    || Command.replaceCommandToDisplay(command).toLowerCase().includes(normalizedQuery)
  );
};

/**
 * 現在のフィルタ入力欄とステータスラジオから条件を読み取る
 */
export const readGestureFilterCriteria = (): GestureFilterCriteria => {
  const queryInput = document.getElementById('gesture_filter_query') as HTMLInputElement | null;
  const statusRadio = document.querySelector<HTMLInputElement>(
    'input[name="gesture_filter_status"]:checked',
  );
  const rawStatus = statusRadio?.value ?? 'all';
  return {
    query: queryInput?.value ?? '',
    status: isGestureFilterStatus(rawStatus) ? rawStatus : 'all',
  };
};

/**
 * 編集直後のジェスチャ行をフィルタ条件変更まで表示維持する
 */
export const retainGestureRow = (gestureId: string): void => {
  const row = document.getElementById(gestureId)?.closest('tr');
  if (row) {
    row.dataset.filterRetained = 'true';
  }
};

/**
 * 編集直後の表示維持状態をすべて解除する
 */
export const clearRetainedGestureRows = (): void => {
  const tableBody = document.getElementById('gesture_table_body');
  if (!tableBody) {
    return;
  }
  tableBody.querySelectorAll<HTMLTableRowElement>('tr[data-filter-retained]').forEach((row) => {
    delete row.dataset.filterRetained;
    row.classList.remove('is-filter-retained');
  });
};

/**
 * ジェスチャ設定テーブルの各行と0件メッセージにフィルタ条件を適用する
 */
export const applyGestureFilter = (option: LibOption): void => {
  const tableBody = document.getElementById('gesture_table_body');
  if (!tableBody) {
    return;
  }
  const criteria = readGestureFilterCriteria();
  let visibleCount = 0;

  tableBody.querySelectorAll<HTMLTableRowElement>('tr[data-gesture-id]').forEach((row) => {
    const gestureId = row.dataset.gestureId;
    const def = gestureId ? GESTURE_DEFINITION_MAP.get(gestureId) : undefined;
    if (!gestureId || !def) {
      return;
    }
    const command = option.getParam(gestureId, '');
    const matched = matchesGestureFilter(def, command, criteria);
    const isRetained = row.dataset.filterRetained === 'true';
    const isVisible = matched || isRetained;
    row.classList.toggle('is-hidden', !isVisible);
    row.classList.toggle('is-filter-retained', !matched && isRetained);
    if (isVisible) {
      visibleCount += 1;
    }
  });

  const emptyEl = document.getElementById('gesture_filter_empty');
  if (emptyEl) {
    emptyEl.classList.toggle('is-hidden', visibleCount > 0);
  }
};

/**
 * フィルタ入力欄のプレースホルダーと aria-label を選択言語に合わせて更新する
 */
export const updateGestureFilterLabels = (language: LanguageCode): void => {
  const queryInput = document.getElementById('gesture_filter_query') as HTMLInputElement | null;
  if (!queryInput) {
    return;
  }
  queryInput.placeholder = lang.gestureFilterPlaceholder[language];
  queryInput.setAttribute('aria-label', lang.gestureFilterAriaLabel[language]);
};

/**
 * ジェスチャ一覧フィルタのDOMイベントを登録する
 */
export const registerGestureFilterEvents = ({option, signal}: GestureFilterEventParams): void => {
  const queryInput = document.getElementById('gesture_filter_query');
  if (queryInput) {
    addTrustedEventListener(queryInput, 'input', () => {
      clearRetainedGestureRows();
      applyGestureFilter(option);
    }, signal);
  }

  document.querySelectorAll<HTMLInputElement>('input[name="gesture_filter_status"]').forEach(
    (radioEl) => {
      addTrustedEventListener(radioEl, 'change', () => {
        clearRetainedGestureRows();
        applyGestureFilter(option);
      }, signal);
    },
  );
};
