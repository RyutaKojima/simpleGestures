export type LanguageCode = 'English' | 'Japanese';

export interface GestureLabel {
  English: string;
  Japanese: string;
}

export type GestureId =
  | 'gesture_back'
  | 'gesture_close_all'
  | 'gesture_close_all_background'
  | 'gesture_close_left_tab'
  | 'gesture_close_left_tab_without_pinned'
  | 'gesture_close_right_tab'
  | 'gesture_close_right_tab_without_pinned'
  | 'gesture_close_tab'
  | 'gesture_close_tab_without_pinned'
  | 'gesture_duplicate_tab'
  | 'gesture_forward'
  | 'gesture_last_active_tab'
  | 'gesture_last_tab'
  | 'gesture_new_tab'
  | 'gesture_new_tab_background'
  | 'gesture_next_tab'
  | 'gesture_open_extension'
  | 'gesture_open_option'
  | 'gesture_pin_tab'
  | 'gesture_prev_tab'
  | 'gesture_reload'
  | 'gesture_reload_all'
  | 'gesture_reload_without_cache'
  | 'gesture_scroll_bottom'
  | 'gesture_scroll_top'
  | 'gesture_stop'
  | 'gesture_tab_history_back'
  | 'gesture_window_maximize'
  | 'gesture_window_minimize'
  | 'gesture_window_normalize';

export type GestureActionCode = GestureId extends `gesture_${infer Code}` ? Code : never;

export type ContentActionCode = 'back' | 'forward' | 'scroll_bottom' | 'scroll_top' | 'stop';

export type BackgroundActionCode = Exclude<GestureActionCode, ContentActionCode>;

type SnakeToCamel<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<SnakeToCamel<Tail>>}`
  : S;

export type GestureOptionKey = SnakeToCamel<GestureId>;

export type GestureDefinition = {
  [K in GestureId]: {
    defaultCommand: string;
    id: K;
    label: GestureLabel;
    optionKey: SnakeToCamel<K>;
  };
}[GestureId];

export const GESTURE_PREFIX = 'gesture_';

export const toGestureActionCode = (id: GestureId): GestureActionCode =>
  id.slice(GESTURE_PREFIX.length) as GestureActionCode;

export const toGestureId = (actionCode: string): string =>
  `${GESTURE_PREFIX}${actionCode}`;

/**
 * 全有効ジェスチャの単一情報源（表示順・ID・Optionキー・既定コマンド・多言語ラベル）。
 */
export const GESTURE_DEFINITIONS: readonly GestureDefinition[] = [
  {
    defaultCommand: 'D',
    id: 'gesture_new_tab',
    label: {
      English: 'New tab/Open the link in a new tab',
      Japanese: '新しいタブ/新しいタブでリンクを開く',
    },
    optionKey: 'gestureNewTab',
  },
  {
    defaultCommand: '',
    id: 'gesture_new_tab_background',
    label: {
      English: 'New tab/Open the link in a new tab(in the background)',
      Japanese: '新しいタブ/新しいタブでリンクを開く(バックグラウンドで開く)',
    },
    optionKey: 'gestureNewTabBackground',
  },
  {
    defaultCommand: '',
    id: 'gesture_duplicate_tab',
    label: {
      English: 'Duplicate Tab',
      Japanese: 'タブを複製する',
    },
    optionKey: 'gestureDuplicateTab',
  },
  {
    defaultCommand: '',
    id: 'gesture_pin_tab',
    label: {
      English: 'Pin the tab',
      Japanese: 'タブを固定/解除',
    },
    optionKey: 'gesturePinTab',
  },
  {
    defaultCommand: 'DU',
    id: 'gesture_reload',
    label: {
      English: 'Reload',
      Japanese: 'ページを再読み込み',
    },
    optionKey: 'gestureReload',
  },
  {
    defaultCommand: '',
    id: 'gesture_reload_without_cache',
    label: {
      English: 'Reload without cache',
      Japanese: 'キャッシュを使用せずにページを再読み込み',
    },
    optionKey: 'gestureReloadWithoutCache',
  },
  {
    defaultCommand: '',
    id: 'gesture_reload_all',
    label: {
      English: 'Reload all tabs',
      Japanese: '全てのページを再読み込み',
    },
    optionKey: 'gestureReloadAll',
  },
  {
    defaultCommand: '',
    id: 'gesture_stop',
    label: {
      English: 'Stop loading',
      Japanese: 'ページの読み込みを停止',
    },
    optionKey: 'gestureStop',
  },
  {
    defaultCommand: 'R',
    id: 'gesture_forward',
    label: {
      English: 'Forward',
      Japanese: '進む',
    },
    optionKey: 'gestureForward',
  },
  {
    defaultCommand: 'L',
    id: 'gesture_back',
    label: {
      English: 'Back',
      Japanese: '戻る',
    },
    optionKey: 'gestureBack',
  },
  {
    defaultCommand: '',
    id: 'gesture_scroll_top',
    label: {
      English: 'Scroll to top',
      Japanese: 'ページの先頭までスクロール',
    },
    optionKey: 'gestureScrollTop',
  },
  {
    defaultCommand: '',
    id: 'gesture_scroll_bottom',
    label: {
      English: 'Scroll to bottom',
      Japanese: 'ページの最後までスクロール',
    },
    optionKey: 'gestureScrollBottom',
  },
  {
    defaultCommand: '',
    id: 'gesture_next_tab',
    label: {
      English: 'Go to right tab',
      Japanese: '右のタブへ',
    },
    optionKey: 'gestureNextTab',
  },
  {
    defaultCommand: '',
    id: 'gesture_prev_tab',
    label: {
      English: 'Go to left tab',
      Japanese: '左のタブへ',
    },
    optionKey: 'gesturePrevTab',
  },
  {
    defaultCommand: '',
    id: 'gesture_last_active_tab',
    label: {
      English: 'Switch to last active tab',
      Japanese: '直前に開いていたタブへ',
    },
    optionKey: 'gestureLastActiveTab',
  },
  {
    defaultCommand: '',
    id: 'gesture_tab_history_back',
    label: {
      English: 'Go back in active tab history',
      Japanese: 'アクティブタブ履歴をさかのぼる',
    },
    optionKey: 'gestureTabHistoryBack',
  },
  {
    defaultCommand: '',
    id: 'gesture_last_tab',
    label: {
      English: 'Open last tab',
      Japanese: '閉じたタブを開く',
    },
    optionKey: 'gestureLastTab',
  },
  {
    defaultCommand: 'DR',
    id: 'gesture_close_tab_without_pinned',
    label: {
      English: 'Close tab (without pinned)',
      Japanese: 'タブを閉じる(固定されたタブを除く）',
    },
    optionKey: 'gestureCloseTabWithoutPinned',
  },
  {
    defaultCommand: '',
    id: 'gesture_close_left_tab_without_pinned',
    label: {
      English: 'Close the left tab (without pinned)',
      Japanese: '左のタブを閉じる(固定されたタブを除く）',
    },
    optionKey: 'gestureCloseLeftTabWithoutPinned',
  },
  {
    defaultCommand: '',
    id: 'gesture_close_right_tab_without_pinned',
    label: {
      English: 'Close the right tab (without pinned)',
      Japanese: '右のタブを閉じる(固定されたタブを除く）',
    },
    optionKey: 'gestureCloseRightTabWithoutPinned',
  },
  {
    defaultCommand: '',
    id: 'gesture_close_tab',
    label: {
      English: 'Close tab',
      Japanese: 'タブを閉じる',
    },
    optionKey: 'gestureCloseTab',
  },
  {
    defaultCommand: '',
    id: 'gesture_close_left_tab',
    label: {
      English: 'Close the left tab',
      Japanese: '左のタブを閉じる',
    },
    optionKey: 'gestureCloseLeftTab',
  },
  {
    defaultCommand: '',
    id: 'gesture_close_right_tab',
    label: {
      English: 'Close the right tab',
      Japanese: '右のタブを閉じる',
    },
    optionKey: 'gestureCloseRightTab',
  },
  {
    defaultCommand: '',
    id: 'gesture_close_all_background',
    label: {
      English: 'Close all background tabs',
      Japanese: '同一ウィンドウの他のタブを閉じる',
    },
    optionKey: 'gestureCloseAllBackground',
  },
  {
    defaultCommand: '',
    id: 'gesture_close_all',
    label: {
      English: 'Close all tabs',
      Japanese: '同一ウィンドウの全てのタブを閉じる',
    },
    optionKey: 'gestureCloseAll',
  },
  {
    defaultCommand: '',
    id: 'gesture_window_maximize',
    label: {
      English: 'Window maximize',
      Japanese: 'ウィンドウを最大化',
    },
    optionKey: 'gestureWindowMaximize',
  },
  {
    defaultCommand: '',
    id: 'gesture_window_minimize',
    label: {
      English: 'Window minimize',
      Japanese: 'ウィンドウを最小化',
    },
    optionKey: 'gestureWindowMinimize',
  },
  {
    defaultCommand: '',
    id: 'gesture_window_normalize',
    label: {
      English: 'Window size to normal',
      Japanese: 'ウィンドウを通常サイズにする',
    },
    optionKey: 'gestureWindowNormalize',
  },
  {
    defaultCommand: 'RDL',
    id: 'gesture_open_extension',
    label: {
      English: 'Open chrome extension page',
      Japanese: 'Google Chromeの「拡張機能」ページを開く',
    },
    optionKey: 'gestureOpenExtension',
  },
  {
    defaultCommand: 'RDLU',
    id: 'gesture_open_option',
    label: {
      English: 'Open simpleGesture option page',
      Japanese: 'simpleGestureの設定を開く',
    },
    optionKey: 'gestureOpenOption',
  },
];

export const GESTURE_ID_LIST: readonly GestureId[] =
  GESTURE_DEFINITIONS.map((def) => def.id);

export const GESTURE_DEFAULT_MAP: Readonly<Record<GestureId, string>> =
  GESTURE_DEFINITIONS.reduce<Record<GestureId, string>>(
    (acc, def) => {
      acc[def.id] = def.defaultCommand;
      return acc;
    },
    {} as Record<GestureId, string>,
  );

export const GESTURE_LABEL_MAP: Readonly<Record<GestureId, GestureLabel>> =
  GESTURE_DEFINITIONS.reduce<Record<GestureId, GestureLabel>>(
    (acc, def) => {
      acc[def.id] = def.label;
      return acc;
    },
    {} as Record<GestureId, GestureLabel>,
  );
