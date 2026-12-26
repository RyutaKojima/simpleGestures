import Mouse, { HTMLChildElement, HTMLElementEvent } from './mouse';

describe('Mouse - button state', () => {
  let mouse: Mouse;

  beforeEach(() => {
    mouse = new Mouse();
  });

  it('should manage button state and reset correctly', () => {
    expect(mouse.isOn(Mouse.LEFT_BUTTON)).toBeFalsy();

    mouse.setOn(Mouse.LEFT_BUTTON);
    expect(mouse.isOn(Mouse.LEFT_BUTTON)).toBe(true);

    mouse.setOff(Mouse.LEFT_BUTTON);
    expect(mouse.isOn(Mouse.LEFT_BUTTON)).toBe(false);

    mouse.setLeft(true);
    expect(mouse.isLeft()).toBe(true);

    mouse.setRight(true);
    expect(mouse.isRight()).toBe(true);

    mouse.reset();
    expect(mouse.isLeft()).toBeFalsy();
  });
});

describe('Mouse - getHref', () => {
  const createMockEvent = (
    targetHref?: string,
    parentHref?: string,
  ): HTMLElementEvent<HTMLChildElement> => {
    const parentLink = parentHref
      ? ({ href: parentHref } as unknown as HTMLLinkElement)
      : null;

    const target = {
      closest: (selector: string) => (selector === 'a' ? parentLink : null),
      href: targetHref || '',
    } as unknown as HTMLChildElement;

    return { target } as unknown as HTMLElementEvent<HTMLChildElement>;
  };

  it('returns http and https URLs', () => {
    const httpEvent = createMockEvent('http://example.com/test');
    expect(Mouse.getHref(httpEvent)).toBe('http://example.com/test');

    const httpsEvent = createMockEvent('https://example.com/test');
    expect(Mouse.getHref(httpsEvent)).toBe('https://example.com/test');

    const parentEvent = createMockEvent('', 'https://example.com/parent');
    expect(Mouse.getHref(parentEvent)).toBe('https://example.com/parent');

    const relativeEvent = createMockEvent('/relative/path');
    expect(Mouse.getHref(relativeEvent)).toBe('http://localhost/relative/path');
  });

  it('rejects unsafe URLs (javascript, data, file) and empty href', () => {
    const jsEvent = createMockEvent('javascript:alert(1)');
    expect(Mouse.getHref(jsEvent)).toBeNull();

    const dataEvent = createMockEvent('data:text/html,<script>alert(1)</script>');
    expect(Mouse.getHref(dataEvent)).toBeNull();

    const fileEvent = createMockEvent('file:///etc/passwd');
    expect(Mouse.getHref(fileEvent)).toBeNull();

    const emptyEvent = createMockEvent('');
    expect(Mouse.getHref(emptyEvent)).toBeNull();
  });

  it('rejects non-string rawHref values (numbers, booleans, objects)', () => {
    const numberEvent = createMockEvent(12345 as unknown as string);
    expect(Mouse.getHref(numberEvent)).toBeNull();

    const booleanEvent = createMockEvent(true as unknown as string);
    expect(Mouse.getHref(booleanEvent)).toBeNull();

    const objectEvent = createMockEvent({ href: 'test' } as unknown as string);
    expect(Mouse.getHref(objectEvent)).toBeNull();
  });
});

describe('Mouse - getHref edge targets', () => {
  it('handles null, Text node, and objects without closest safely', () => {
    expect(Mouse.getHref({ target: null } as unknown as MouseEvent)).toBeNull();

    const anchor = document.createElement('a');
    anchor.href = 'https://example.com/from-text';
    const textNode = document.createTextNode('label');
    anchor.appendChild(textNode);
    expect(Mouse.getHref({ target: textNode } as unknown as MouseEvent)).toBe(
      'https://example.com/from-text',
    );

    const orphanText = document.createTextNode('orphan');
    expect(Mouse.getHref({ target: orphanText } as unknown as MouseEvent)).toBeNull();

    expect(Mouse.getHref({ target: {} } as unknown as MouseEvent)).toBeNull();
  });
});

