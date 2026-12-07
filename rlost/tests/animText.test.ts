import { describe, expect, it, vi } from "vitest";
import { animIn, animOut } from "../src/utils/animText";

// A stand-in for a real page element: just the parts animIn/animOut use.
function fakeElement(runningAnimations = 0) {
  const oldAnimations = Array.from({ length: runningAnimations }, () => ({ cancel: vi.fn() }));
  const newAnimation = { id: "new animation" };
  const animate = vi.fn(() => newAnimation);
  const elem = {
    style: {} as Record<string, string>,
    getAnimations: () => oldAnimations,
    animate,
  };

  return { elem: elem as unknown as HTMLElement, style: elem.style, animate, oldAnimations, newAnimation };
}

describe("animIn", () => {
  it("cancels any animations already running", () => {
    const { elem, oldAnimations } = fakeElement(2);

    animIn(elem, 400, 0.8);

    oldAnimations.forEach((anim) => expect(anim.cancel).toHaveBeenCalledOnce());
  });

  it("leaves the element fully visible at normal size", () => {
    const { elem, style } = fakeElement();

    animIn(elem, 400, 0.8);

    expect(style.opacity).toBe("1");
    expect(style.transform).toBe("scale(1)");
  });

  it("fades in from the starting scale in 3 steps by default", () => {
    const { elem, animate } = fakeElement();

    animIn(elem, 400, 0.8);

    expect(animate).toHaveBeenCalledWith(
      [
        { opacity: 0, transform: "scale(0.8)", easing: "steps(3, end)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { delay: 0, duration: 400, fill: "backwards" },
    );
  });

  it("uses a custom delay and number of steps", () => {
    const { elem, animate } = fakeElement();

    animIn(elem, 700, 0.8, 150, 5);

    const [keyframes, options] = animate.mock.calls[0] as unknown as [Keyframe[], KeyframeAnimationOptions];
    expect(keyframes[0].easing).toBe("steps(5, end)");
    expect(options).toEqual({ delay: 150, duration: 700, fill: "backwards" });
  });

  it("returns the new animation", () => {
    const { elem, newAnimation } = fakeElement();

    expect(animIn(elem, 400, 0.8)).toBe(newAnimation);
  });
});

describe("animOut", () => {
  it("cancels any animations already running", () => {
    const { elem, oldAnimations } = fakeElement(1);

    animOut(elem, 400, 0.8);

    expect(oldAnimations[0].cancel).toHaveBeenCalledOnce();
  });

  it("leaves the element hidden at the ending scale", () => {
    const { elem, style } = fakeElement();

    animOut(elem, 400, 0.5);

    expect(style.opacity).toBe("0");
    expect(style.transform).toBe("scale(0.5)");
  });

  it("fades out to the ending scale in 3 steps by default", () => {
    const { elem, animate } = fakeElement();

    animOut(elem, 400, 0.5);

    expect(animate).toHaveBeenCalledWith(
      [
        { opacity: 1, transform: "scale(1)", easing: "steps(3, end)" },
        { opacity: 0, transform: "scale(0.5)" },
      ],
      { delay: 0, duration: 400, fill: "backwards" },
    );
  });

  it("uses a custom delay and number of steps", () => {
    const { elem, animate } = fakeElement();

    animOut(elem, 300, 0.5, 100, 4);

    const [keyframes, options] = animate.mock.calls[0] as unknown as [Keyframe[], KeyframeAnimationOptions];
    expect(keyframes[0].easing).toBe("steps(4, end)");
    expect(options).toEqual({ delay: 100, duration: 300, fill: "backwards" });
  });

  it("returns the new animation", () => {
    const { elem, newAnimation } = fakeElement();

    expect(animOut(elem, 400, 0.5)).toBe(newAnimation);
  });
});
