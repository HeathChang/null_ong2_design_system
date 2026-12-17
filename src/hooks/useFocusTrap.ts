import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** 포커스 가능한 요소 셀렉터 */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * 컨테이너 내부로 포커스를 가두는 훅.
 * 모달, 다이얼로그 등 사용자가 컨테이너 밖으로 Tab을 통해 빠져나가면 안 되는 경우 사용한다.
 *
 * - 활성화 시: `initialFocus`가 있으면 그 요소로, 없으면 첫 포커스 가능 요소로 이동
 * - 비활성화 시: 이전 포커스 요소로 복원 (`restoreFocus: false` 면 하지 않는다.
 *   배경에 `inert`를 함께 거는 경우, 이 복원은 배경 처리를 풀기 전에 일어나 실제 브라우저에서 무시될 수 있다.
 *   그럴 때는 복원을 끄고 배경 처리를 푼 뒤에 직접 포커스를 되돌린다. Modal 이 그렇게 한다)
 * - Tab / Shift+Tab으로 마지막/첫 요소에서 순환
 */
export function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  isActive: boolean,
  options: { initialFocus?: RefObject<HTMLElement | null>; restoreFocus?: boolean } = {},
): void {
  const { initialFocus, restoreFocus = true } = options;
  // 열린 동안 값이 바뀌어도 트랩을 다시 걸지 않도록 ref 로 읽는다 (정리할 때의 값을 쓴다).
  // 닫는 렌더에서 함께 바뀐 값도 반영되도록 렌더 중에 갱신한다(useEscapeKey 와 같은 방식).
  const restoreFocusRef = useRef(restoreFocus);
  restoreFocusRef.current = restoreFocus;

  useEffect(() => {
    if (!isActive) return;
    const container = ref.current;
    if (!container) return;

    const previousActiveElement = document.activeElement as HTMLElement | null;

    function getFocusableElements(): HTMLElement[] {
      if (!container) return [];
      return Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
    }

    // 첫 진입 시 포커스 이동.
    // 확인 다이얼로그처럼 특정 버튼에서 시작해야 하는 경우를 위해 지정할 수 있게 한다.
    const requested = initialFocus?.current ?? null;
    if (requested !== null && container.contains(requested)) {
      requested.focus();
    } else {
      const focusables = getFocusableElements();
      if (focusables.length > 0) {
        focusables[0]?.focus();
      } else {
        container.focus();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Tab') return;

      const elements = getFocusableElements();
      if (elements.length === 0) {
        event.preventDefault();
        return;
      }

      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) return;

      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (restoreFocusRef.current) previousActiveElement?.focus?.();
    };
  }, [ref, isActive, initialFocus]);
}
