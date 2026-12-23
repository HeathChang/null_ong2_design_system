import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider, useToast } from './Toast.ui';
import type { ToastApi } from './Toast.ui';

function TestTrigger({ message, variant }: { message: string; variant?: 'success' | 'danger' }) {
  const toast = useToast();
  return (
    <button
      onClick={() => {
        if (variant === 'success') toast.success(message);
        else if (variant === 'danger') toast.danger(message);
        else toast.show(message);
      }}
    >
      알림
    </button>
  );
}

describe('Toast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it('should throw when useToast is used outside provider', () => {
    // 의도적 console.error 억제
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<TestTrigger message="X" />)).toThrow();
    spy.mockRestore();
  });

  it('should show toast when triggered', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider>
        <TestTrigger message="저장되었습니다" variant="success" />
      </ToastProvider>
    );
    await user.click(screen.getByRole('button', { name: '알림' }));
    expect(screen.getByText('저장되었습니다')).toBeInTheDocument();
  });

  it('should auto-dismiss after duration', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider>
        <TestTrigger message="자동 소멸" />
      </ToastProvider>
    );
    await user.click(screen.getByRole('button', { name: '알림' }));
    expect(screen.getByText('자동 소멸')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(3100);
    });
    expect(screen.queryByText('자동 소멸')).not.toBeInTheDocument();
  });

  it('should dismiss when close button is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider>
        <TestTrigger message="수동 닫기" />
      </ToastProvider>
    );
    await user.click(screen.getByRole('button', { name: '알림' }));
    expect(screen.getByText('수동 닫기')).toBeInTheDocument();

    await user.click(screen.getByLabelText('알림 닫기'));
    expect(screen.queryByText('수동 닫기')).not.toBeInTheDocument();
  });

  it('should use role="alert" for danger variant', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider>
        <TestTrigger message="오류" variant="danger" />
      </ToastProvider>
    );
    await user.click(screen.getByRole('button', { name: '알림' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });


  it('should pause the auto-dismiss timer while hovered', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider>
        <TestTrigger message="읽는 중" />
      </ToastProvider>
    );
    await user.click(screen.getByRole('button', { name: '알림' }));

    await user.hover(screen.getByText('읽는 중'));
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.getByText('읽는 중')).toBeInTheDocument();

    await user.unhover(screen.getByText('읽는 중'));
    act(() => {
      jest.advanceTimersByTime(3100);
    });
    expect(screen.queryByText('읽는 중')).not.toBeInTheDocument();
  });

  describe('pause state after a toast is removed', () => {
    let api: ToastApi;
    function Capture() {
      api = useToast();
      return <button>바깥</button>;
    }
    const setup = (maxToasts = 5) => {
      render(
        <ToastProvider maxToasts={maxToasts}>
          <Capture />
        </ToastProvider>
      );
      return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    };
    const show = (message: string, duration = 1000) => {
      let id = '';
      act(() => {
        id = api.show(message, { duration });
      });
      return id;
    };
    const advance = (ms: number) =>
      act(() => {
        jest.advanceTimersByTime(ms);
      });
    const closeButtons = () => screen.getAllByLabelText('알림 닫기');

    it('should auto-dismiss the next toast after closing one with the keyboard', async () => {
      const user = setup();
      show('처음', 0);
      act(() => closeButtons()[0]?.focus());
      await user.keyboard('{Enter}');
      expect(screen.queryByText('처음')).not.toBeInTheDocument();

      show('다음');
      advance(1100);
      expect(screen.queryByText('다음')).not.toBeInTheDocument();
    });

    it('should resume the remaining toasts after closing one with the keyboard', async () => {
      const user = setup();
      show('처음', 0);
      show('남은 것');
      act(() => closeButtons()[0]?.focus());
      await user.keyboard('{Enter}');

      advance(1100);
      expect(screen.queryByText('남은 것')).not.toBeInTheDocument();
    });

    it('should resume when the focused toast is dismissed from code', () => {
      setup();
      const id = show('처음', 0);
      show('남은 것');
      act(() => closeButtons()[0]?.focus());
      act(() => api.dismiss(id));

      advance(1100);
      expect(screen.queryByText('남은 것')).not.toBeInTheDocument();
    });

    it('should resume when the focused toast is pushed out by maxToasts', () => {
      setup(1);
      show('처음', 0);
      act(() => closeButtons()[0]?.focus());
      show('다음');

      advance(1100);
      expect(screen.queryByText('다음')).not.toBeInTheDocument();
    });

    it('should stay paused when another toast is removed while one keeps focus', () => {
      setup();
      show('읽는 중');
      const id = show('다른 것', 0);
      act(() => closeButtons()[0]?.focus());
      act(() => api.dismiss(id));

      advance(5000);
      expect(screen.getByText('읽는 중')).toBeInTheDocument();
    });

    it('should not stay paused after the hovered last toast is removed without a leave event', async () => {
      const user = setup();
      const id = show('처음', 0);
      await user.hover(screen.getByText('처음'));
      act(() => api.dismiss(id));

      show('다음');
      advance(1100);
      expect(screen.queryByText('다음')).not.toBeInTheDocument();
    });

    it('should resume after closing one of several toasts by touch', async () => {
      const user = setup();
      show('처음', 0);
      show('남은 것');
      await user.pointer({ keys: '[TouchA]', target: closeButtons()[0] as HTMLElement });
      expect(screen.queryByText('처음')).not.toBeInTheDocument();

      advance(1100);
      expect(screen.queryByText('남은 것')).not.toBeInTheDocument();
    });

    it('should resume when the hovered toast is dismissed from code and others remain', async () => {
      const user = setup();
      const id = show('처음', 0);
      show('남은 것');
      await user.hover(screen.getByText('처음'));
      act(() => api.dismiss(id));

      advance(1100);
      expect(screen.queryByText('남은 것')).not.toBeInTheDocument();
    });

    it('should stay paused when another toast is removed while one is hovered', async () => {
      const user = setup();
      show('읽는 중');
      const id = show('다른 것', 0);
      await user.hover(screen.getByText('읽는 중'));
      act(() => api.dismiss(id));

      advance(5000);
      expect(screen.getByText('읽는 중')).toBeInTheDocument();
    });

    it('should keep a tapped toast paused until the user taps outside', async () => {
      const user = setup();
      show('읽는 중');
      await user.pointer({ keys: '[TouchA]', target: screen.getByText('읽는 중') });
      advance(5000);
      expect(screen.getByText('읽는 중')).toBeInTheDocument();

      await user.pointer({ keys: '[TouchA]', target: screen.getByRole('button', { name: '바깥' }) });
      advance(1100);
      expect(screen.queryByText('읽는 중')).not.toBeInTheDocument();
    });

    it('should resume when the mouse leaves the window', () => {
      setup();
      show('읽는 중');
      const toast = screen.getByText('읽는 중');
      fireEvent.pointerOver(toast);
      advance(5000);
      expect(toast).toBeInTheDocument();

      fireEvent.pointerOut(toast, { relatedTarget: null });
      advance(1100);
      expect(toast).not.toBeInTheDocument();
    });

    it('should resume when focus moves out of the toast', () => {
      setup();
      show('읽는 중');
      act(() => closeButtons()[0]?.focus());
      advance(5000);
      expect(screen.getByText('읽는 중')).toBeInTheDocument();

      act(() => screen.getByRole('button', { name: '바깥' }).focus());
      advance(1100);
      expect(screen.queryByText('읽는 중')).not.toBeInTheDocument();
    });
  });

  it('should stay paused while hovered even after focus leaves', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider>
        <TestTrigger message="읽는 중" />
      </ToastProvider>
    );
    const trigger = screen.getByRole('button', { name: '알림' });
    await user.click(trigger);
    await user.hover(screen.getByText('읽는 중'));
    act(() => screen.getByLabelText('알림 닫기').focus());
    act(() => trigger.focus());

    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.getByText('읽는 중')).toBeInTheDocument();
  });

  it('should stay paused while focused even after the pointer leaves', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider>
        <TestTrigger message="읽는 중" />
      </ToastProvider>
    );
    await user.click(screen.getByRole('button', { name: '알림' }));
    act(() => screen.getByLabelText('알림 닫기').focus());
    await user.hover(screen.getByText('읽는 중'));
    await user.unhover(screen.getByText('읽는 중'));

    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.getByText('읽는 중')).toBeInTheDocument();
  });

  it('should keep the live region mounted before any toast appears', () => {
    render(
      <ToastProvider>
        <TestTrigger message="X" />
      </ToastProvider>
    );
    const container = screen.getByRole('region', { name: '알림' });
    expect(container).toHaveAttribute('aria-live', 'polite');
  });


  it('should cap the number of visible toasts', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider maxToasts={2}>
        <TestTrigger message="알림" />
      </ToastProvider>
    );
    const trigger = screen.getByRole('button', { name: '알림' });
    await user.click(trigger);
    await user.click(trigger);
    await user.click(trigger);

    expect(document.querySelectorAll('.ds-toast')).toHaveLength(2);
  });

  it('should treat maxToasts=0 as one instead of unlimited', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(
      <ToastProvider maxToasts={0}>
        <TestTrigger message="알림" />
      </ToastProvider>
    );
    const trigger = screen.getByRole('button', { name: '알림' });
    await user.click(trigger);
    await user.click(trigger);
    await user.click(trigger);

    // slice(-0)은 slice(0)과 같아서 아무것도 잘리지 않고 무한히 쌓였다.
    expect(document.querySelectorAll('.ds-toast')).toHaveLength(1);
  });
});
