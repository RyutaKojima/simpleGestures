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
  gesture: Languages;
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
  gesture: {
    ...GESTURE_LABEL_MAP,
    // 後方互換維持のため残置
    gesture_restart: {
      English: 'Restart google chrome',
      Japanese: 'Google Chromeを再起動する',
    },
  },
};

export default lang;
