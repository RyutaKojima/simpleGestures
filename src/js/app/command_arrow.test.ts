import {renderCommandArrows} from './command_arrow';

describe('renderCommandArrows', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
  });

  it('renders RDLU characters as rotated SVG arrows', () => {
    renderCommandArrows(container, 'RDLU');
    const paths = container.querySelectorAll('svg > path');

    expect(paths).toHaveLength(4);
    expect(paths[0].getAttribute('transform')).toBe('rotate(90 12 12)');
    expect(paths[1].getAttribute('transform')).toBe('rotate(180 12 12)');
    expect(paths[2].getAttribute('transform')).toBe('rotate(270 12 12)');
    expect(paths[3].getAttribute('transform')).toBeNull();
  });

  it('renders Unicode arrow characters as rotated SVG arrows', () => {
    renderCommandArrows(container, '↑→↓←');
    const paths = container.querySelectorAll('svg > path');

    expect(paths).toHaveLength(4);
    expect(paths[0].getAttribute('transform')).toBeNull();
    expect(paths[1].getAttribute('transform')).toBe('rotate(90 12 12)');
    expect(paths[2].getAttribute('transform')).toBe('rotate(180 12 12)');
    expect(paths[3].getAttribute('transform')).toBe('rotate(270 12 12)');
  });

  it('renders non-direction characters as text nodes', () => {
    const overflow = '--------------';
    renderCommandArrows(container, overflow);

    expect(container.querySelectorAll('svg')).toHaveLength(0);
    expect(container.textContent).toBe(overflow);
  });

  it('renders XSS payloads safely as text nodes without creating script elements', () => {
    const payload = '<script>alert(1)</script>';
    renderCommandArrows(container, payload);

    expect(container.querySelectorAll('script')).toHaveLength(0);
    expect(container.textContent).toBe(payload);
  });

  it('clears existing children when given an empty string', () => {
    renderCommandArrows(container, 'UD');
    expect(container.querySelectorAll('svg')).toHaveLength(2);

    renderCommandArrows(container, '');
    expect(container.childNodes).toHaveLength(0);
  });
});

describe('renderCommandArrows - template cache', () => {
  it('clones independent SVG elements from cache across repeated renders', () => {
    const firstContainer = document.createElement('div');
    const secondContainer = document.createElement('div');
    renderCommandArrows(firstContainer, 'RR');
    renderCommandArrows(secondContainer, 'R');

    const firstSvgs = firstContainer.querySelectorAll('svg');
    const secondSvg = secondContainer.querySelector('svg');
    expect(firstSvgs).toHaveLength(2);
    expect(firstSvgs[0]).not.toBe(firstSvgs[1]);
    expect(firstSvgs[0]).not.toBe(secondSvg);
  });
});
