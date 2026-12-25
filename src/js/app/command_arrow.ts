const SVG_NS = 'http://www.w3.org/2000/svg';
const ARROW_PATH_D = 'M12 19V5M5.5 11.5L12 5l6.5 6.5';

const DIRECTION_ROTATION: ReadonlyMap<string, number> = new Map([
  ['U', 0],
  ['↑', 0],
  ['R', 90],
  ['→', 90],
  ['D', 180],
  ['↓', 180],
  ['L', 270],
  ['←', 270],
]);

/**
 * 指定角度（度）の丸角太矢印 SVG 要素を生成する。
 * innerHTML および style 属性文字列は使わず、DOM API のみで安全に構築する。
 */
const createArrowSvg = (rotation: number): SVGSVGElement => {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '1em');
  svg.setAttribute('height', '1em');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '3.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  // 注入先ページの CSS による崩れを防ぐため CSSOM 経由で明示設定する
  svg.style.display = 'inline-block';
  svg.style.width = '1em';
  svg.style.height = '1em';
  svg.style.verticalAlign = '-0.125em';
  svg.style.flexShrink = '0';
  svg.style.fill = 'none';
  svg.style.stroke = 'currentColor';

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', ARROW_PATH_D);
  if (rotation !== 0) {
    path.setAttribute('transform', `rotate(${rotation} 12 12)`);
  }
  svg.appendChild(path);

  return svg;
};

/**
 * コマンド文字列（RDLU / ↑↓←→）をインライン SVG 矢印としてコンテナに描画する。
 * 方向以外の文字はテキストノードとして安全に追加する。
 */
export const renderCommandArrows = (container: HTMLElement, commandString: string): void => {
  container.replaceChildren();
  if (!commandString) {
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const char of commandString) {
    const rotation = DIRECTION_ROTATION.get(char);
    if (rotation !== undefined) {
      fragment.appendChild(createArrowSvg(rotation));
    } else {
      fragment.appendChild(document.createTextNode(char));
    }
  }
  container.appendChild(fragment);
};
