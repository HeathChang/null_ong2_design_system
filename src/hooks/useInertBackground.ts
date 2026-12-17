import { useEffect } from 'react';
import type { RefObject } from 'react';

/** 디자인 시스템이 body 최상위에 띄우는 레이어 표식. 배경 처리에서 제외한다. */
const LAYER_SELECTOR = '[data-ds-layer]';

/**
 * 요소마다 몇 개의 오버레이가 배경 처리를 걸었는지와, 처음 걸기 전의 속성 값.
 *
 * 오버레이마다 "걸기 전 값"을 따로 저장해 되돌리면, 형제로 놓인 모달 둘을 한 업데이트에서 닫을 때
 * 먼저 정리된 쪽이 속성을 지운 뒤 나중 쪽이 자기가 저장한 값(앞 모달이 건 inert)을 다시 써서
 * 페이지 전체가 inert로 남는다. 요소별로 세어 마지막 하나가 풀릴 때만 원래 값으로 되돌린다.
 */
interface InertState {
  count: number;
  ariaHidden: string | null;
  inert: string | null;
}
const inertRegistry = new Map<Element, InertState>();

/**
 * 배경 처리가 풀리기를 기다리는 작업(기다리는 요소 → 실행할 일).
 * 요소의 배경 처리가 마지막으로 풀리는 순간(같은 정리 흐름 안에서) 실행한다.
 */
const waitingForRelease = new Map<Element, () => void>();

function flushWaiting(): void {
  waitingForRelease.forEach((task, element) => {
    if (element.closest('[inert]') !== null) return;
    waitingForRelease.delete(element);
    task();
  });
}

/**
 * `element`가 `inert` 밖에 있으면 `task`를 바로 실행하고, 안에 있으면 배경 처리가 풀리는 즉시 실행한다.
 *
 * 형제로 놓인 모달 둘을 한 업데이트에서 닫으면 먼저 정리되는 쪽의 opener 는 다른 모달이 건 `inert` 안에 있다.
 * 실제 브라우저는 `inert` 안의 요소에 포커스를 주지 않으므로, 그 모달이 배경 처리를 푸는 순간까지 기다린다.
 * 같은 정리 흐름 안에서 풀리지 않으면(아직 열린 모달이 있거나 다른 코드가 건 `inert`) 실행하지 않고 버린다.
 * microtask 로 미루지 않는 이유: 같은 커밋의 다른 effect(소비 앱이 옮기는 포커스, 새로 열리는 모달)보다 늦게 돌면
 * 그 결과를 덮어쓴다.
 *
 * @internal Modal 의 포커스 되돌리기용. 공개 API 가 아니다.
 */
export function runWhenNotInert(element: Element, task: () => void): void {
  if (element.closest('[inert]') === null) {
    task();
    return;
  }
  waitingForRelease.set(element, task);
  queueMicrotask(() => {
    if (waitingForRelease.get(element) === task) waitingForRelease.delete(element);
  });
}

function acquire(element: Element): void {
  const existing = inertRegistry.get(element);
  if (existing !== undefined) {
    existing.count += 1;
    return;
  }
  inertRegistry.set(element, {
    count: 1,
    ariaHidden: element.getAttribute('aria-hidden'),
    inert: element.getAttribute('inert'),
  });
  element.setAttribute('aria-hidden', 'true');
  element.setAttribute('inert', '');
}

function release(element: Element): void {
  const state = inertRegistry.get(element);
  if (state === undefined) return;
  state.count -= 1;
  if (state.count > 0) return;
  inertRegistry.delete(element);
  if (state.ariaHidden === null) element.removeAttribute('aria-hidden');
  else element.setAttribute('aria-hidden', state.ariaHidden);
  if (state.inert === null) element.removeAttribute('inert');
  else element.setAttribute('inert', state.inert);
  flushWaiting();
}

/**
 * 모달이 열려 있는 동안 배경 콘텐츠를 보조기술로부터 감춘다.
 *
 * 포커스 트랩은 Tab 이동만 막는다. 스크린리더 사용자는 로터/스와이프로
 * 배경을 그대로 읽을 수 있으므로 `aria-hidden` + `inert`를 함께 건다.
 *
 * 토스트 컨테이너처럼 `data-ds-layer`가 붙은 오버레이 레이어는 건드리지 않는다.
 *
 * 여러 오버레이가 같은 배경을 동시에 가려도 요소마다 세어, 마지막 하나가 풀릴 때만 원래 속성으로 되돌린다.
 */
export function useInertBackground(
  ref: RefObject<HTMLElement | null>,
  isActive: boolean,
): void {
  useEffect(() => {
    if (!isActive) return;
    if (typeof document === 'undefined') return;
    const active = ref.current;
    if (active === null) return;

    const hidden: Element[] = [];
    for (const child of Array.from(document.body.children)) {
      if (child.contains(active)) continue;
      if (child.matches(LAYER_SELECTOR) || child.querySelector(LAYER_SELECTOR) !== null) {
        continue;
      }
      if (child.tagName === 'SCRIPT' || child.tagName === 'STYLE') continue;
      acquire(child);
      hidden.push(child);
    }

    return () => {
      for (const child of hidden) release(child);
    };
  }, [ref, isActive]);
}
