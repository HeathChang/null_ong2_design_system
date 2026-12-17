import { useRef } from 'react';
import { renderHook } from '@testing-library/react';
import { useInertBackground } from './useInertBackground';
import { useRestoreFocus } from './useRestoreFocus';

describe('useRestoreFocus', () => {
  let opener: HTMLButtonElement;
  let other: HTMLButtonElement;

  beforeEach(() => {
    opener = document.createElement('button');
    opener.textContent = '열기';
    other = document.createElement('button');
    other.textContent = '다른 곳';
    document.body.append(opener, other);
    opener.focus();
  });

  afterEach(() => {
    opener.remove();
    other.remove();
    jest.restoreAllMocks();
  });

  it('should return focus to the element that was focused when it became active', () => {
    const { rerender } = renderHook(({ active }) => useRestoreFocus(active), {
      initialProps: { active: true },
    });
    // 활성화된 동안 포커스가 사라졌다(다이얼로그 안의 버튼이 지워진 상황)
    opener.blur();
    expect(document.body).toHaveFocus();

    rerender({ active: false });
    expect(opener).toHaveFocus();
  });

  it('should also restore when the owner unmounts while active', () => {
    const { unmount } = renderHook(() => useRestoreFocus(true));
    opener.blur();

    unmount();
    expect(opener).toHaveFocus();
  });

  it('should not override focus that other code already moved elsewhere', () => {
    const { rerender } = renderHook(({ active }) => useRestoreFocus(active), {
      initialProps: { active: true },
    });
    other.focus();

    rerender({ active: false });
    expect(other).toHaveFocus();
  });

  it('should not try to focus the remembered element once it is gone', () => {
    const focusSpy = jest.spyOn(opener, 'focus');
    const { rerender } = renderHook(({ active }) => useRestoreFocus(active), {
      initialProps: { active: true },
    });
    opener.remove();

    rerender({ active: false });
    expect(focusSpy).not.toHaveBeenCalled();
  });

  it('should only let focus scroll when the element ended up off screen', () => {
    const focusSpy = jest.spyOn(opener, 'focus');
    const { rerender } = renderHook(({ active }) => useRestoreFocus(active), {
      initialProps: { active: true },
    });
    opener.blur();
    jest.spyOn(opener, 'getBoundingClientRect').mockReturnValue({
      top: window.innerHeight + 500,
      bottom: window.innerHeight + 540,
      left: 0,
      right: 100,
    } as DOMRect);

    rerender({ active: false });
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: false });
  });

  it('should not scroll when the element is still on screen', () => {
    const focusSpy = jest.spyOn(opener, 'focus');
    const { rerender } = renderHook(({ active }) => useRestoreFocus(active), {
      initialProps: { active: true },
    });
    opener.blur();

    rerender({ active: false });
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('should wait until the background is no longer inert, whatever the hook order', () => {
    const inertAtFocus: boolean[] = [];
    jest.spyOn(opener, 'focus').mockImplementation(() => {
      inertAtFocus.push(opener.closest('[inert]') !== null);
    });
    const overlay = document.createElement('div');
    document.body.append(overlay);

    // 일부러 배경 처리 훅보다 **앞에** 선언한다. 정리도 이 순서로 돈다.
    const { rerender } = renderHook(
      ({ active }) => {
        useRestoreFocus(active);
        const ref = useRef<HTMLElement | null>(overlay);
        useInertBackground(ref, active);
      },
      { initialProps: { active: true } },
    );
    opener.blur();
    expect(opener).toHaveAttribute('inert');

    rerender({ active: false });
    expect(inertAtFocus).toEqual([false]);
    overlay.remove();
  });
});
