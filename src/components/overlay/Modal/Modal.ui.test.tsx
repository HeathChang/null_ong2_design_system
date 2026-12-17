import { useEffect, useRef, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from './Modal.ui';

describe('Modal', () => {
  it('should not render when isOpen is false', () => {
    render(
      <Modal isOpen={false} onClose={() => {}} title="제목">
        본문
      </Modal>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should render when isOpen is true', () => {
    render(
      <Modal isOpen onClose={() => {}} title="제목">
        본문
      </Modal>
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('should render title and body', () => {
    render(
      <Modal isOpen onClose={() => {}} title="확인">
        삭제하시겠습니까?
      </Modal>
    );
    expect(screen.getByText('확인')).toBeInTheDocument();
    expect(screen.getByText('삭제하시겠습니까?')).toBeInTheDocument();
  });

  it('should call onClose when close button is clicked', async () => {
    const handleClose = jest.fn();
    render(
      <Modal isOpen onClose={handleClose}>
        본문
      </Modal>
    );
    await userEvent.click(screen.getByLabelText('닫기'));
    expect(handleClose).toHaveBeenCalled();
  });

  it('should call onClose on ESC key', async () => {
    const handleClose = jest.fn();
    render(
      <Modal isOpen onClose={handleClose}>
        본문
      </Modal>
    );
    await userEvent.keyboard('{Escape}');
    expect(handleClose).toHaveBeenCalled();
  });

  it('should not close on ESC when closeOnEscape is false', async () => {
    const handleClose = jest.fn();
    render(
      <Modal isOpen onClose={handleClose} closeOnEscape={false}>
        본문
      </Modal>
    );
    await userEvent.keyboard('{Escape}');
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('should render footer when provided', () => {
    render(
      <Modal isOpen onClose={() => {}} footer={<button>확인</button>}>
        본문
      </Modal>
    );
    expect(screen.getByRole('button', { name: '확인' })).toBeInTheDocument();
  });

  it('should set aria-modal="true"', () => {
    render(
      <Modal isOpen onClose={() => {}}>
        본문
      </Modal>
    );
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
  });


  describe('배경 처리', () => {
    it('should lock body scroll while open', () => {
      const { unmount } = render(
        <Modal isOpen onClose={() => {}}>
          본문
        </Modal>
      );
      expect(document.body.style.overflow).toBe('hidden');

      unmount();
      expect(document.body.style.overflow).toBe('');
    });

    it('should hide background siblings from assistive tech', () => {
      const background = document.createElement('div');
      document.body.appendChild(background);

      const { unmount } = render(
        <Modal isOpen onClose={() => {}}>
          본문
        </Modal>
      );
      expect(background).toHaveAttribute('aria-hidden', 'true');
      expect(background).toHaveAttribute('inert');

      unmount();
      expect(background).not.toHaveAttribute('aria-hidden');
      background.remove();
    });
  });

  describe('오버레이 클릭', () => {
    function getOverlay(): HTMLElement {
      const overlay = document.querySelector('.ds-modal-overlay');
      if (overlay === null) throw new Error('오버레이를 찾지 못했습니다');
      return overlay as HTMLElement;
    }

    it('should close when the overlay itself is clicked', async () => {
      const handleClose = jest.fn();
      render(
        <Modal isOpen onClose={handleClose}>
          본문
        </Modal>
      );

      await userEvent.click(getOverlay());
      expect(handleClose).toHaveBeenCalled();
    });

    it('should not close when closeOnOverlayClick is false', async () => {
      const handleClose = jest.fn();
      render(
        <Modal isOpen onClose={handleClose} closeOnOverlayClick={false}>
          본문
        </Modal>
      );

      await userEvent.click(getOverlay());
      expect(handleClose).not.toHaveBeenCalled();
    });

    it('should not close when a drag started inside the dialog ends on the overlay', () => {
      const handleClose = jest.fn();
      render(
        <Modal isOpen onClose={handleClose}>
          <span data-testid="body-text">드래그할 본문</span>
        </Modal>
      );

      const overlay = getOverlay();
      // 본문에서 마우스를 누르고 오버레이에서 떼면 click은 공통 조상인 오버레이에서 발생한다.
      fireEvent.mouseDown(screen.getByTestId('body-text'));
      fireEvent.mouseUp(overlay);
      fireEvent.click(overlay);

      expect(handleClose).not.toHaveBeenCalled();
    });
  });

  describe('겹친 모달', () => {
    it('should only close the topmost modal on ESC', async () => {
      const closeOuter = jest.fn();
      const closeInner = jest.fn();

      render(
        <>
          <Modal isOpen onClose={closeOuter} title="바깥">
            바깥 본문
          </Modal>
          <Modal isOpen onClose={closeInner} title="안쪽">
            안쪽 본문
          </Modal>
        </>
      );

      await userEvent.keyboard('{Escape}');
      expect(closeInner).toHaveBeenCalledTimes(1);
      expect(closeOuter).not.toHaveBeenCalled();
    });
  });


  describe('포커스 관리', () => {
    it('should move focus into the dialog when opened', () => {
      render(
        <Modal isOpen onClose={() => {}} title="제목">
          <button type="button">본문 버튼</button>
        </Modal>
      );
      // 첫 포커스 가능 요소는 헤더의 닫기 버튼이다.
      expect(screen.getByRole('button', { name: '닫기' })).toHaveFocus();
    });

    it('should focus the dialog itself when it has no focusable content', () => {
      render(
        <Modal isOpen onClose={() => {}} showCloseButton={false}>
          본문만 있음
        </Modal>
      );
      expect(screen.getByRole('dialog')).toHaveFocus();
    });

    it('should keep Tab inside the dialog', async () => {
      render(
        <Modal isOpen onClose={() => {}} showCloseButton={false}>
          <button type="button">하나</button>
          <button type="button">둘</button>
        </Modal>
      );
      screen.getByRole('button', { name: '둘' }).focus();

      await userEvent.tab();
      expect(screen.getByRole('button', { name: '하나' })).toHaveFocus();
    });

    it('should restore focus to the opener when closed', async () => {
      function Harness() {
        const [isOpen, setIsOpen] = useState(false);
        return (
          <>
            <button type="button" onClick={() => setIsOpen(true)}>
              열기
            </button>
            <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} showCloseButton={false}>
              본문
            </Modal>
          </>
        );
      }

      render(<Harness />);
      const opener = screen.getByRole('button', { name: '열기' });
      await userEvent.click(opener);
      expect(screen.getByRole('dialog')).toHaveFocus();

      await userEvent.keyboard('{Escape}');
      expect(opener).toHaveFocus();
    });

    /*
     * jsdom 은 inert 를 구현하지 않아서, inert 안의 요소에 focus() 를 불러도 포커스가 간다.
     * 실제 브라우저는 inert 안의 요소에 포커스를 주지 않는다. 여기서 그 동작을 흉내 낸다.
     * 정리 순서가 틀리면(배경 inert 를 풀기 전에 포커스를 되돌리면) 실제 브라우저에서 포커스가 body 로 빠진다.
     */
    describe('실제 브라우저의 inert 동작', () => {
      /** 시간 순서 기록: focus 호출(inert 안이면 무시됨 표시)과 scrollTo 호출 */
      const events: string[] = [];
      const focusCallsWhileInert: string[] = [];
      let originalFocus: PropertyDescriptor | undefined;

      beforeAll(() => {
        // user-event 는 처음 쓰일 때 HTMLElement.prototype.focus 를 바꿔 둔다.
        // 먼저 한 번 불러 두어야 아래에서 덮어쓴 함수가 테스트 순서와 상관없이 유지된다.
        userEvent.setup();
      });

      beforeEach(() => {
        events.length = 0;
        focusCallsWhileInert.length = 0;
        originalFocus = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'focus');
        const descriptor = originalFocus;
        Object.defineProperty(HTMLElement.prototype, 'focus', {
          configurable: true,
          writable: true,
          value: function focus(this: HTMLElement, options?: FocusOptions) {
            const name = this.textContent ?? this.tagName;
            if (this.closest('[inert]') !== null) {
              focusCallsWhileInert.push(name);
              events.push(`focus-ignored:${name}`);
              return;
            }
            events.push(`focus:${name}`);
            const native = (descriptor?.get?.call(this) ?? descriptor?.value) as
              | ((this: HTMLElement, o?: FocusOptions) => void)
              | undefined;
            native?.call(this, options);
          },
        });
      });

      afterEach(() => {
        if (originalFocus !== undefined) {
          Object.defineProperty(HTMLElement.prototype, 'focus', originalFocus);
        }
      });

      function Harness() {
        const [isOpen, setIsOpen] = useState(false);
        return (
          <>
            <button type="button" onClick={() => setIsOpen(true)}>
              열기
            </button>
            <Modal
              isOpen={isOpen}
              onClose={() => setIsOpen(false)}
              title="제목"
              footer={
                <button type="button" onClick={() => setIsOpen(false)}>
                  확인
                </button>
              }
            >
              본문
            </Modal>
          </>
        );
      }

      it('should restore focus to the opener after the background is no longer inert (ESC)', async () => {
        render(<Harness />);
        const opener = screen.getByRole('button', { name: '열기' });
        await userEvent.click(opener);
        expect(screen.getByRole('button', { name: '닫기' })).toHaveFocus();

        await userEvent.keyboard('{Escape}');
        expect(focusCallsWhileInert).toEqual([]);
        expect(opener).toHaveFocus();
      });

      it('should restore focus to the opener when closed from a footer button', async () => {
        render(<Harness />);
        const opener = screen.getByRole('button', { name: '열기' });
        await userEvent.click(opener);

        await userEvent.click(screen.getByRole('button', { name: '확인' }));
        expect(focusCallsWhileInert).toEqual([]);
        expect(opener).toHaveFocus();
      });

      it('should restore focus when the modal unmounts while open', async () => {
        function Outer() {
          const [show, setShow] = useState(true);
          const [isOpen, setIsOpen] = useState(false);
          return (
            <>
              <button type="button" onClick={() => setIsOpen(true)}>
                열기
              </button>
              {show && (
                <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="제목">
                  <button type="button" onClick={() => setShow(false)}>
                    모달째 치우기
                  </button>
                </Modal>
              )}
            </>
          );
        }
        render(<Outer />);
        const opener = screen.getByRole('button', { name: '열기' });
        await userEvent.click(opener);

        await userEvent.click(screen.getByRole('button', { name: '모달째 치우기' }));
        expect(focusCallsWhileInert).toEqual([]);
        expect(opener).toHaveFocus();
        expect(opener.closest('[inert]')).toBeNull();
      });

      it('should restore the scroll position before moving focus back', async () => {
        const scrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
        const scrollTo = window.scrollTo;
        Object.defineProperty(window, 'scrollY', { configurable: true, value: 240 });
        window.scrollTo = jest.fn(() => {
          events.push('scrollTo');
        });
        try {
          render(<Harness />);
          const opener = screen.getByRole('button', { name: '열기' });
          await userEvent.click(opener);
          events.length = 0;

          await userEvent.keyboard('{Escape}');
          expect(events).toContain('scrollTo');
          expect(events.indexOf('scrollTo')).toBeLessThan(events.indexOf('focus:열기'));
        } finally {
          window.scrollTo = scrollTo;
          if (scrollY !== undefined) Object.defineProperty(window, 'scrollY', scrollY);
          else delete (window as { scrollY?: number }).scrollY;
        }
      });

      it('should not leave the page inert when two sibling modals close together', async () => {
        function Siblings() {
          const [a, setA] = useState(false);
          const [b, setB] = useState(false);
          return (
            <>
              <button type="button" onClick={() => setA(true)}>
                열기
              </button>
              <Modal isOpen={a} onClose={() => setA(false)} title="A">
                <button type="button" onClick={() => setB(true)}>
                  B 열기
                </button>
              </Modal>
              <Modal isOpen={b} onClose={() => setB(false)} title="B">
                <button
                  type="button"
                  onClick={() => {
                    setB(false);
                    setA(false);
                  }}
                >
                  모두 닫기
                </button>
              </Modal>
            </>
          );
        }
        const { container } = render(<Siblings />);
        const opener = screen.getByRole('button', { name: '열기' });
        await userEvent.click(opener);
        await userEvent.click(screen.getByRole('button', { name: 'B 열기' }));
        expect(container).toHaveAttribute('inert');

        await userEvent.click(screen.getByRole('button', { name: '모두 닫기' }));
        expect(container).not.toHaveAttribute('inert');
        expect(container).not.toHaveAttribute('aria-hidden');
        expect(opener).toHaveFocus();
      });

      it('should keep the page inert while another sibling modal is still open', async () => {
        function Siblings() {
          const [a, setA] = useState(false);
          const [b, setB] = useState(false);
          return (
            <>
              <button type="button" onClick={() => setA(true)}>
                열기
              </button>
              <Modal isOpen={a} onClose={() => setA(false)} title="A">
                <button type="button" onClick={() => setB(true)}>
                  B 열기
                </button>
              </Modal>
              <Modal isOpen={b} onClose={() => setB(false)} title="B">
                <button type="button" onClick={() => setB(false)}>
                  B만 닫기
                </button>
              </Modal>
            </>
          );
        }
        const { container } = render(<Siblings />);
        await userEvent.click(screen.getByRole('button', { name: '열기' }));
        await userEvent.click(screen.getByRole('button', { name: 'B 열기' }));

        await userEvent.click(screen.getByRole('button', { name: 'B만 닫기' }));
        // A 는 아직 열려 있으므로 배경은 그대로 inert 여야 한다
        expect(container).toHaveAttribute('inert');
        expect(screen.getByRole('button', { name: 'B 열기' })).toHaveFocus();
      });

      it('should not take focus back from where the app moved it after sibling modals close together', async () => {
        function Siblings() {
          const [a, setA] = useState(false);
          const [b, setB] = useState(false);
          const [saved, setSaved] = useState(false);
          const headingRef = useRef<HTMLHeadingElement>(null);
          useEffect(() => {
            if (saved) headingRef.current?.focus();
          }, [saved]);
          return (
            <>
              <h1 ref={headingRef} tabIndex={-1}>
                결과
              </h1>
              <button type="button" onClick={() => setA(true)}>
                열기
              </button>
              <Modal isOpen={a} onClose={() => setA(false)} title="A">
                <button type="button" onClick={() => setB(true)}>
                  B 열기
                </button>
              </Modal>
              <Modal isOpen={b} onClose={() => setB(false)} title="B">
                <button
                  type="button"
                  onClick={() => {
                    setB(false);
                    setA(false);
                    setSaved(true);
                  }}
                >
                  저장
                </button>
              </Modal>
            </>
          );
        }
        render(<Siblings />);
        await userEvent.click(screen.getByRole('button', { name: '열기' }));
        await userEvent.click(screen.getByRole('button', { name: 'B 열기' }));

        await userEvent.click(screen.getByRole('button', { name: '저장' }));
        await act(async () => {
          await Promise.resolve();
        });
        expect(screen.getByRole('heading', { name: '결과' })).toHaveFocus();
      });

      it('should remember the opener for a modal opened in the same update that closes two siblings', async () => {
        function Siblings() {
          const [a, setA] = useState(false);
          const [b, setB] = useState(false);
          const [c, setC] = useState(false);
          return (
            <>
              <button type="button" onClick={() => setA(true)}>
                열기
              </button>
              <Modal isOpen={a} onClose={() => setA(false)} title="A">
                <button type="button" onClick={() => setB(true)}>
                  B 열기
                </button>
              </Modal>
              <Modal isOpen={b} onClose={() => setB(false)} title="B">
                <button
                  type="button"
                  onClick={() => {
                    setB(false);
                    setA(false);
                    setC(true);
                  }}
                >
                  다음
                </button>
              </Modal>
              <Modal isOpen={c} onClose={() => setC(false)} title="C">
                <button type="button" onClick={() => setC(false)}>
                  C 닫기
                </button>
              </Modal>
            </>
          );
        }
        render(<Siblings />);
        const opener = screen.getByRole('button', { name: '열기' });
        await userEvent.click(opener);
        await userEvent.click(screen.getByRole('button', { name: 'B 열기' }));
        await userEvent.click(screen.getByRole('button', { name: '다음' }));

        await userEvent.click(screen.getByRole('button', { name: 'C 닫기' }));
        expect(opener).toHaveFocus();
      });
    });
  });


  describe('initialFocusRef', () => {
    it('should focus the requested element instead of the close button', () => {
      function Harness() {
        const cancelRef = useRef<HTMLButtonElement>(null);
        return (
          <Modal
            isOpen
            onClose={() => {}}
            title="삭제 확인"
            initialFocusRef={cancelRef}
            footer={
              <>
                <button type="button" ref={cancelRef}>
                  취소
                </button>
                <button type="button">삭제</button>
              </>
            }
          >
            되돌릴 수 없습니다.
          </Modal>
        );
      }

      render(<Harness />);
      expect(screen.getByRole('button', { name: '취소' })).toHaveFocus();
    });
  });

  describe('접근 가능한 이름', () => {
    it('should name a title-less dialog with aria-label', () => {
      render(
        <Modal isOpen onClose={() => {}} aria-label="이미지 미리보기">
          본문
        </Modal>
      );
      expect(screen.getByRole('dialog', { name: '이미지 미리보기' })).toBeInTheDocument();
    });

    it('should prefer the visible title over aria-label', () => {
      render(
        <Modal isOpen onClose={() => {}} title="삭제 확인" aria-label="무시되는 이름">
          본문
        </Modal>
      );
      const dialog = screen.getByRole('dialog', { name: '삭제 확인' });
      expect(dialog).not.toHaveAttribute('aria-label');
    });
  });
});
