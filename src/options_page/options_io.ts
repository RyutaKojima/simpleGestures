import Option from '../js/app/domains/ValueObjects/option';
import lang from '../js/app/lang';
import LibOption from '../js/app/lib_option';
import {addTrustedEventListener} from './dom_utils';

export interface OptionsIoEventParams {
  onImported: () => void;
  option: LibOption;
  signal: AbortSignal;
}

const EXPORT_FILE_NAME = 'simpleGestures-options.json';

const showIoStatus = (message: string, isError: boolean): void => {
  const statusElement = document.getElementById('io_status_message');
  if (!statusElement) {
    return;
  }
  statusElement.textContent = message;
  statusElement.classList.toggle('is-danger', isError);
};

/**
 * 現在の設定を JSON ファイルとしてダウンロードする
 */
export const exportOptionsToFile = (option: LibOption): void => {
  const json = JSON.stringify(option.serialize(), null, 2);
  const blob = new Blob([json], {type: 'application/json'});
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = EXPORT_FILE_NAME;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
};

/**
 * インポートされた JSON 文字列を検証し Option オブジェクトに変換する
 */
export const parseImportedOptionsJson = (rawText: string): Option | null => {
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return new Option(parsed as Record<string, unknown>);
  } catch {
    return null;
  }
};

const readFileAsText = (file: File): Promise<string> => {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsText(file);
  });
};

const handleImportFileChange = async (
  fileInput: HTMLInputElement,
  params: OptionsIoEventParams,
): Promise<void> => {
  const {onImported, option} = params;
  const file = fileInput.files?.[0];
  if (!file) {
    return;
  }
  try {
    const rawText = await readFileAsText(file);
    const parsedOption = parseImportedOptionsJson(rawText);
    if (!parsedOption) {
      showIoStatus(lang.importOptionsInvalid[option.getLanguage()], true);
      return;
    }
    option.setRawStorageData(parsedOption.toJson());
    await option.save();
    onImported();
    showIoStatus(lang.importOptionsSuccess[option.getLanguage()], false);
  } catch (error) {
    console.error(error);
    showIoStatus(lang.importOptionsInvalid[option.getLanguage()], true);
  } finally {
    fileInput.value = '';
  }
};

/**
 * 設定エクスポート / インポートボタンの信頼済みイベントを登録する
 */
export const registerOptionsIoEvents = (params: OptionsIoEventParams): void => {
  const {option, signal} = params;
  const exportButton = document.getElementById('export_options');
  const importButton = document.getElementById('import_options');
  const fileInput = document.getElementById('import_options_file') as HTMLInputElement | null;

  if (exportButton) {
    addTrustedEventListener(exportButton, 'click', () => {
      exportOptionsToFile(option);
      showIoStatus(lang.exportOptionsSuccess[option.getLanguage()], false);
    }, signal);
  }

  if (importButton && fileInput) {
    addTrustedEventListener(importButton, 'click', () => {
      fileInput.click();
    }, signal);

    addTrustedEventListener(fileInput, 'change', () => {
      void handleImportFileChange(fileInput, params).catch(console.error);
    }, signal);
  }
};
