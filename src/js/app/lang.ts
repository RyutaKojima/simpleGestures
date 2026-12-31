import {GESTURE_LABEL_MAP, GestureLabel} from './gestures';

interface Languages {
  [key: string]: GestureLabel;
}

interface LanguageLines {
  English: readonly [string, string];
  Japanese: readonly [string, string];
}

interface LanguageConfig {
  confirmGestureReplace: GestureLabel;
  confirmOptionReset: GestureLabel;
  drawGesturePrompt: LanguageLines;
  exportOptionsSuccess: GestureLabel;
  gesture: Languages;
  gestureFilterAriaLabel: GestureLabel;
  gestureFilterPlaceholder: GestureLabel;
  importOptionsInvalid: GestureLabel;
  importOptionsSuccess: GestureLabel;
  resetGestureButton: GestureLabel;
}

const lang: LanguageConfig = {
  confirmGestureReplace: {
    English: 'Already assigned to "{action}". Do you want to replace it?',
    Japanese: 'すでに「{action}」に設定されています。入れ替えますか？',
  },
  confirmOptionReset: {
    English: 'Reset all settings. Is it OK?',
    Japanese: '全ての設定を初期状態に戻します。実行しますか？',
  },
  drawGesturePrompt: {
    English: ['Please draw a gesture', '   with this frame   '],
    Japanese: ['この枠内にジェスチャを', '　　描いてください　　'],
  },
  exportOptionsSuccess: {
    English: 'Settings exported.',
    Japanese: '設定をエクスポートしました。',
  },
  gesture: {
    ...GESTURE_LABEL_MAP,
  },
  gestureFilterAriaLabel: {
    English: 'Filter gestures',
    Japanese: 'ジェスチャを絞り込み',
  },
  gestureFilterPlaceholder: {
    English: 'Filter by action or command...',
    Japanese: 'アクション名やコマンドで絞り込み...',
  },
  importOptionsInvalid: {
    English: 'Invalid settings file.',
    Japanese: '無効な設定ファイルです。',
  },
  importOptionsSuccess: {
    English: 'Settings imported.',
    Japanese: '設定をインポートしました。',
  },
  resetGestureButton: {
    English: 'Clear gesture for {action}',
    Japanese: '{action}のジェスチャをクリア',
  },
};

export default lang;
