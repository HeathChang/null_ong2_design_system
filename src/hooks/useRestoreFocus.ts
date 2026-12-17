import { useEffect } from 'react';
import { runWhenNotInert } from './useInertBackground';

/** 세로로 화면 안에 보이는가 (스크롤 잠금은 세로 위치만 되돌린다). */
function isInViewport(element: Element): boolean {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom >= 0 && top <= window.innerHeight;
}

/**
 * 활성화되는 순간 포커스가 있던 요소를 기억했다가, 비활성화되면(또는 언마운트되면) 그 요소로 포커스를 되돌린다.
 *
 * 실제 브라우저는 `inert` 안의 요소에 포커스를 주지 않는다(jsdom 은 `inert`를 구현하지 않아 테스트에서는 드러나지 않는다).
 * 그래서 기억한 요소가 아직 `inert` 안이면 배경 처리가 풀리는 순간까지 기다렸다가 되돌린다(`runWhenNotInert`).
 * Modal 에서는 스크롤 잠금·배경 처리 훅 뒤에 선언해, 보통은 같은 정리 흐름에서 그 둘이 풀린 직후 곧바로 되돌린다.
 *
 * 되돌릴 때 포커스가 이미 다른 요소에 있으면(닫히면서 다른 코드가 포커스를 옮겼으면) 덮어쓰지 않는다.
 * 포커스를 잃은 경우(`body`)에만 되돌린다.
 *
 * 기억하는 시점은 활성화된 첫 커밋이다. 이때는 Portal 이 아직 내용을 그리지 않아
 * 배경에 `inert`가 걸리기 전이므로 포커스를 연 요소가 그대로 남아 있다.
 * 같은 커밋에서 `autoFocus`로 포커스가 이미 옮겨 갔다면 그 요소를 기억한다(Modal 은 Portal 이 한 박자 늦게 그려 해당 없다).
 */
export function useRestoreFocus(isActive: boolean): void {
  useEffect(() => {
    if (!isActive) return;
    if (typeof document === 'undefined') return;

    const previous = document.activeElement;
    if (previous === null || previous === document.body) return;

    function restore(): void {
      if (previous === null || !previous.isConnected) return;
      const current = document.activeElement;
      if (current !== null && current !== document.body) return;
      // 스크롤 위치는 스크롤 잠금이 이미 되돌렸다. 화면 안에 있으면 focus() 가 다시 스크롤하지 않게 하고,
      // 모달이 열린 동안 레이아웃이 바뀌어 화면 밖으로 밀렸으면 보이도록 스크롤을 허용한다.
      (previous as HTMLElement | SVGElement).focus?.({ preventScroll: isInViewport(previous) });
    }

    return () => {
      runWhenNotInert(previous, restore);
    };
  }, [isActive]);
}
