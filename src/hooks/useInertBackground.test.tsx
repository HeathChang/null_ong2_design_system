import { useRef } from 'react';
import { render } from '@testing-library/react';
import { runWhenNotInert, useInertBackground } from './useInertBackground';

function Overlay({ isActive }: { isActive: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useInertBackground(ref, isActive);
  return <div ref={ref} data-testid="overlay" />;
}

describe('useInertBackground', () => {
  let background: HTMLDivElement;
  let layer: HTMLDivElement;

  beforeEach(() => {
    background = document.createElement('div');
    background.id = 'app-root';
    document.body.appendChild(background);

    layer = document.createElement('div');
    layer.setAttribute('data-ds-layer', 'toast');
    document.body.appendChild(layer);
  });

  afterEach(() => {
    background.remove();
    layer.remove();
  });

  it('should hide background siblings from assistive tech while active', () => {
    render(<Overlay isActive />);
    expect(background).toHaveAttribute('aria-hidden', 'true');
    expect(background).toHaveAttribute('inert');
  });

  it('should leave design-system layers alone', () => {
    render(<Overlay isActive />);
    expect(layer).not.toHaveAttribute('aria-hidden');
    expect(layer).not.toHaveAttribute('inert');
  });

  it('should not touch the subtree that contains the overlay', () => {
    const { container } = render(<Overlay isActive />);
    const host = container.parentElement;
    expect(host).not.toHaveAttribute('aria-hidden');
  });

  it('should restore the original attributes on deactivation', () => {
    background.setAttribute('aria-hidden', 'false');
    const { unmount } = render(<Overlay isActive />);
    expect(background).toHaveAttribute('aria-hidden', 'true');

    unmount();
    expect(background).toHaveAttribute('aria-hidden', 'false');
    expect(background).not.toHaveAttribute('inert');
  });

  it('should do nothing while inactive', () => {
    render(<Overlay isActive={false} />);
    expect(background).not.toHaveAttribute('aria-hidden');
  });
  it('should hide the background again when reopened after closing', () => {
    const { rerender } = render(<Overlay isActive />);
    rerender(<Overlay isActive={false} />);
    expect(background).not.toHaveAttribute('inert');

    rerender(<Overlay isActive />);
    expect(background).toHaveAttribute('inert');
    expect(background).toHaveAttribute('aria-hidden', 'true');
  });

  it('should keep the background hidden until the last of several overlays is released', () => {
    background.setAttribute('aria-hidden', 'false');
    function Two({ first, second }: { first: boolean; second: boolean }) {
      return (
        <>
          <Overlay isActive={first} />
          <Overlay isActive={second} />
        </>
      );
    }
    const { rerender } = render(<Two first second />);

    rerender(<Two first={false} second />);
    expect(background).toHaveAttribute('inert');
    expect(background).toHaveAttribute('aria-hidden', 'true');

    rerender(<Two first={false} second={false} />);
    expect(background).not.toHaveAttribute('inert');
    expect(background).toHaveAttribute('aria-hidden', 'false');
  });

  describe('runWhenNotInert', () => {
    it('should run right away when the element is not inside inert', () => {
      const task = jest.fn();
      runWhenNotInert(background, task);
      expect(task).toHaveBeenCalledTimes(1);
    });

    it('should run as soon as the background is released', () => {
      const task = jest.fn();
      const { rerender } = render(<Overlay isActive />);
      runWhenNotInert(background, task);
      expect(task).not.toHaveBeenCalled();

      rerender(<Overlay isActive={false} />);
      expect(task).toHaveBeenCalledTimes(1);
    });

    it('should drop the task when the inert is not released in the same pass', async () => {
      const task = jest.fn();
      const { rerender } = render(<Overlay isActive />);
      runWhenNotInert(background, task);
      await Promise.resolve();

      rerender(<Overlay isActive={false} />);
      expect(task).not.toHaveBeenCalled();
    });
  });
});
