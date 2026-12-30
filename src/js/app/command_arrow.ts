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

const ARROW_TEMPLATE_CACHE = new WeakMap<Document, Map<number, SVGSVGElement>>();

/**
 * 指定角度（度）の丸角太矢印 SVG テンプレート要素を構築する。
 * innerHTML および style 属性文字列は使わず、DOM API のみで安全に構築する。
 */
const buildArrowSvgTemplate = (ownerDocument: Document, rotation: number): SVGSVGElement => {
  const svg = ownerDocument.createElementNS(SVG_NS, 'svg');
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

  const path = ownerDocument.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', ARROW_PATH_D);
  if (rotation !== 0) {
    path.setAttribute('transform', `rotate(${rotation} 12 12)`);
  }
  svg.appendChild(path);

  return svg;
};

const createArrowSvg = (ownerDocument: Document, rotation: number): SVGSVGElement => {
  let docCache = ARROW_TEMPLATE_CACHE.get(ownerDocument);
  if (!docCache) {
    docCache = new Map<number, SVGSVGElement>();
    ARROW_TEMPLATE_CACHE.set(ownerDocument, docCache);
  }
  let template = docCache.get(rotation);
  if (!template) {
    template = buildArrowSvgTemplate(ownerDocument, rotation);
    docCache.set(rotation, template);
  }
  return template.cloneNode(true) as SVGSVGElement;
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

  const {ownerDocument} = container;
  const fragment = ownerDocument.createDocumentFragment();
  for (const char of commandString) {
    const rotation = DIRECTION_ROTATION.get(char);
    if (rotation !== undefined) {
      fragment.appendChild(createArrowSvg(ownerDocument, rotation));
    } else {
      fragment.appendChild(ownerDocument.createTextNode(char));
    }
  }
  container.appendChild(fragment);
};
