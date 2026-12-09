import { useEffect, useRef } from "react";

// 打开的弹窗按顺序入栈，Esc 只关闭最上面的一个（如报告叠在测量详情上时，先关报告）
const stack: symbol[] = [];

/**
 * 弹窗打开时按 Esc 关闭
 * @param active 弹窗是否打开
 * @param onEscape 关闭回调
 */
export function useEscapeKey(active: boolean, onEscape: (() => void) | undefined) {
  const callback = useRef(onEscape);
  callback.current = onEscape;

  useEffect(() => {
    if (!active || !callback.current) return;
    const id = Symbol("dialog");
    stack.push(id);
    const handler = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || stack[stack.length - 1] !== id) return;
      e.preventDefault();
      callback.current?.();
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      const i = stack.indexOf(id);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}
