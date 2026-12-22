"use client";
import type { TOCItemType } from "fumadocs-core/toc";
import {
  type MotionValue,
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "motion/react";
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "../../lib/cn";
import { useTOCItems } from "./index";

const DEFAULT_ITEM_HEIGHT = 32;
const DEFAULT_MIN_VISIBLE = 4;
const DEFAULT_MAX_VISIBLE = 9;

// Velocity tuning
const DESKTOP_VELOCITY_MULTIPLIER = 2.0;
const DESKTOP_RELEASE_PROJECTION = 8;
const DESKTOP_SPRING_VELOCITY_SCALE = 10;

// Mobile: higher values for more responsive feel
const MOBILE_VELOCITY_MULTIPLIER = 1.5;
const MOBILE_RELEASE_PROJECTION = 5;
const MOBILE_SPRING_VELOCITY_SCALE = 6;

function getItemOffset(depth: number): number {
  if (depth <= 2) return 12;
  if (depth === 3) return 24;
  return 36;
}

// The mobile wheel stays above the text. Use the same reading edge for
// navigation and scroll tracking, even when the bar changes height.
function readingInset(wheel: HTMLElement | null) {
  const bar = wheel?.closest<HTMLElement>("[data-toc-bar]");
  return bar ? bar.offsetHeight + 16 : 0;
}

export type WheelTOCItemsProps = ComponentProps<"div"> & {
  itemHeight?: number;
  minVisible?: number;
  maxVisible?: number;
};

export function WheelTOCItems({
  className,
  itemHeight = DEFAULT_ITEM_HEIGHT,
  minVisible = DEFAULT_MIN_VISIBLE,
  maxVisible = DEFAULT_MAX_VISIBLE,
  ...props
}: WheelTOCItemsProps) {
  const items = useTOCItems();
  const containerRef = useRef<HTMLDivElement>(null);

  // Motion value for wheel scroll position (in item units)
  const scrollPosition = useMotionValue(0);
  const [isDragging, setIsDragging] = useState(false);
  const isUserControlling = useRef(false);

  // Drag tracking
  const dragStartY = useRef(0);
  const dragStartScroll = useRef(0);
  const lastDragY = useRef(0);
  const lastDragTime = useRef(0);
  const velocityRef = useRef(0);
  const isTouchInput = useRef(false); // Track if current interaction is touch

  // Track last scrolled item to avoid redundant scrolls
  const lastScrolledIndex = useRef(-1);

  // Track active scroll animation so we can cancel it
  const scrollAnimationRef = useRef<ReturnType<typeof animate> | null>(null);

  // Adjust visible count based on number of items (between MIN and MAX)
  const visibleCount = Math.max(
    minVisible,
    Math.min(maxVisible, items.length + 2),
  );

  // Calculate wheel geometry
  const itemAngle = 360 / Math.max(visibleCount * 2, items.length + 4);
  const radius = itemHeight / Math.tan((itemAngle * Math.PI) / 180);
  const containerHeight = Math.min(
    visibleCount * itemHeight,
    Math.round(radius * 2 + itemHeight * 0.25),
  );
  const quarterCount = Math.floor(visibleCount / 2);

  // Transform scroll position to wheel rotation
  const wheelRotation = useTransform(
    scrollPosition,
    (scroll) => `translateZ(${-radius}px) rotateX(${itemAngle * scroll}deg)`,
  );

  // Scroll page to item using motion animate for cancellable smooth scrolling
  const scrollToItem = useCallback(
    (index: number, isTouch = false) => {
      const clampedIndex = Math.max(0, Math.min(items.length - 1, index));
      const item = items[clampedIndex];
      if (!item) return;

      const el = document.getElementById(item.url.slice(1));
      if (!el) return;

      // Calculate target scroll position
      const targetY = el.getBoundingClientRect().top + window.scrollY - readingInset(containerRef.current);

      // Cancel any existing scroll animation
      if (scrollAnimationRef.current) {
        scrollAnimationRef.current.stop();
      }

      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        window.scrollTo({ top: targetY, behavior: "instant" });
        return;
      }

      // Slower, gentler scroll on mobile to prevent glitchy behavior
      const springConfig = isTouch
        ? { stiffness: 80, damping: 25, mass: 1 }
        : { stiffness: 200, damping: 30, mass: 0.5 };

      // Animate scroll with motion - this is cancellable and doesn't queue
      scrollAnimationRef.current = animate(window.scrollY, targetY, {
        type: "spring",
        ...springConfig,
        onUpdate: (value) => window.scrollTo(0, value),
      });
    },
    [items],
  );

  // Don't scroll page during drag - only on release
  // This prevents the glitchy fighting between touch gesture and programmatic scroll on mobile Safari

  // Animate wheel to position with wobble effect
  const animateToPosition = useCallback(
    (targetIndex: number, withWobble = false) => {
      if (items.length === 0) return;

      const clampedTarget = Math.max(
        0,
        Math.min(items.length - 1, targetIndex),
      );

      const springVelocityScale = isTouchInput.current
        ? MOBILE_SPRING_VELOCITY_SCALE
        : DESKTOP_SPRING_VELOCITY_SCALE;

      if (withWobble) {
        animate(scrollPosition, clampedTarget, {
          type: "spring",
          stiffness: 400,
          damping: 25,
          mass: 0.8,
          velocity: velocityRef.current * springVelocityScale,
        });
      } else {
        animate(scrollPosition, clampedTarget, {
          type: "spring",
          stiffness: 1000,
          damping: 0,
        });
      }

      scrollToItem(clampedTarget, isTouchInput.current);
    },
    [scrollPosition, items.length, scrollToItem],
  );

  // Handle momentum after drag release
  const handleRelease = useCallback(() => {
    if (items.length === 0) return;

    const currentPos = scrollPosition.get();
    const velocity = velocityRef.current;

    const releaseProjection = isTouchInput.current
      ? MOBILE_RELEASE_PROJECTION
      : DESKTOP_RELEASE_PROJECTION;
    const springVelocityScale = isTouchInput.current
      ? MOBILE_SPRING_VELOCITY_SCALE
      : DESKTOP_SPRING_VELOCITY_SCALE;

    // Project where we'd end up based on velocity, then snap to nearest item
    const projectedEnd = currentPos + velocity * releaseProjection;
    const targetIndex = Math.round(projectedEnd);
    const clampedTarget = Math.max(0, Math.min(items.length - 1, targetIndex));

    // Lower stiffness + lower damping = more wobble during deceleration
    // Pass velocity directly so spring continues the motion naturally
    animate(scrollPosition, clampedTarget, {
      type: "spring",
      stiffness: 120,
      damping: 14,
      mass: 0.6,
      velocity: velocity * springVelocityScale,
      onComplete: () => {
        setTimeout(() => {
          isUserControlling.current = false;
          lastScrolledIndex.current = -1;
        }, 150);
      },
    });

    scrollToItem(clampedTarget, isTouchInput.current);
  }, [scrollPosition, items.length, scrollToItem]);

  // Drag handlers
  const handleDragStart = useCallback(
    (clientY: number) => {
      isUserControlling.current = true;
      setIsDragging(true);
      dragStartY.current = clientY;
      dragStartScroll.current = scrollPosition.get();
      lastDragY.current = clientY;
      lastDragTime.current = performance.now();
      velocityRef.current = 0;
    },
    [scrollPosition],
  );

  const handleDragMove = useCallback(
    (clientY: number) => {
      if (!isUserControlling.current || items.length === 0) return;

      const now = performance.now();
      const deltaY = clientY - lastDragY.current;
      const deltaTime = now - lastDragTime.current;

      const velocityMultiplier = isTouchInput.current
        ? MOBILE_VELOCITY_MULTIPLIER
        : DESKTOP_VELOCITY_MULTIPLIER;

      // Calculate velocity with multiplier
      // Use less smoothing on touch for more responsive feel
      if (deltaTime > 0) {
        const instantVelocity =
          (-deltaY / itemHeight) * (16 / deltaTime) * velocityMultiplier;
        const smoothing = isTouchInput.current ? 0.4 : 0.7;
        velocityRef.current =
          velocityRef.current * smoothing + instantVelocity * (1 - smoothing);
      }

      lastDragY.current = clientY;
      lastDragTime.current = now;

      // Update scroll position with soft boundaries (rubber band at edges)
      const totalDeltaY = clientY - dragStartY.current;
      const scrollDelta = -totalDeltaY / itemHeight;
      let newScroll = dragStartScroll.current + scrollDelta;

      // Soft clamp with resistance at edges
      const minScroll = -0.3;
      const maxScroll = items.length - 0.7;
      if (newScroll < minScroll) {
        newScroll = minScroll + (newScroll - minScroll) * 0.3;
      } else if (newScroll > maxScroll) {
        newScroll = maxScroll + (newScroll - maxScroll) * 0.3;
      }

      scrollPosition.set(newScroll);
    },
    [scrollPosition, items.length, itemHeight],
  );

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
    // A tap must reach the button's click handler. Snapping on touchend
    // would move a different target under the finger before click fires.
    if (lastDragY.current === dragStartY.current) {
      isUserControlling.current = false;
      return;
    }
    handleRelease();
  }, [handleRelease]);

  // Mouse events
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      isTouchInput.current = false;
      handleDragStart(e.clientY);
    },
    [handleDragStart],
  );

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => handleDragMove(e.clientY);
    const handleMouseUp = () => handleDragEnd();

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, handleDragMove, handleDragEnd]);

  // Touch events - use native listeners for non-passive touchmove
  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      isTouchInput.current = true;
      const touch = e.touches[0];
      if (touch) handleDragStart(touch.clientY);
    },
    [handleDragStart],
  );

  // Native touch listeners to prevent page scroll during wheel interaction
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onTouchMove = (e: TouchEvent) => {
      if (!isUserControlling.current) return;
      e.preventDefault(); // Stop page from scrolling
      const touch = e.touches[0];
      if (touch) handleDragMove(touch.clientY);
    };

    const onTouchEnd = () => {
      if (!isUserControlling.current) return;
      handleDragEnd();
    };

    // Must be non-passive to allow preventDefault
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("touchend", onTouchEnd);
    container.addEventListener("touchcancel", onTouchEnd);

    return () => {
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
      container.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [handleDragMove, handleDragEnd]);

  // Calculate continuous scroll position based on progress through sections
  // This interpolates between headings rather than snapping
  useEffect(() => {
    if (isUserControlling.current || items.length === 0) return;

    const calculateScrollPosition = () => {
      if (isUserControlling.current) return;

      const headingPositions = items.map((item) => {
        const el = document.getElementById(item.url.slice(1));
        return el ? el.getBoundingClientRect().top + window.scrollY : 0;
      });

      const scrollY = window.scrollY;
      const viewportTop = scrollY + readingInset(containerRef.current);

      // Find which section we're in and how far through it
      for (let i = 0; i < headingPositions.length; i++) {
        const currentPos = headingPositions[i];
        const nextPos =
          headingPositions[i + 1] ?? document.documentElement.scrollHeight;

        if (viewportTop >= currentPos && viewportTop < nextPos) {
          const sectionLength = nextPos - currentPos;
          const progress =
            sectionLength > 0 ? (viewportTop - currentPos) / sectionLength : 0;

          // Interpolate: current index + progress toward next
          const continuousIndex = i + Math.min(progress, 0.99);

          animate(scrollPosition, continuousIndex, {
            type: "spring",
            stiffness: 300,
            damping: 30,
          });
          return;
        }
      }

      // Before first heading or edge case - snap to first
      if (viewportTop < headingPositions[0]) {
        animate(scrollPosition, 0, {
          type: "spring",
          stiffness: 300,
          damping: 30,
        });
      }
    };

    calculateScrollPosition();
    window.addEventListener("scroll", calculateScrollPosition, {
      passive: true,
    });
    return () => window.removeEventListener("scroll", calculateScrollPosition);
  }, [items, scrollPosition]);

  // Item click handler
  const handleItemClick = useCallback(
    (index: number) => {
      isUserControlling.current = true;
      animateToPosition(index, true);
      setTimeout(() => {
        isUserControlling.current = false;
      }, 100);
    },
    [animateToPosition],
  );

  if (items.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-3 text-xs text-muted-foreground">
        No headings found
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="listbox"
      tabIndex={0}
      className={cn(
        "relative overflow-hidden touch-none",
        isDragging ? "cursor-grabbing" : "cursor-grab",
        className,
      )}
      style={{
        height: containerHeight,
        perspective: "1000px",
      }}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      {...props}
    >
      {/* 3D wheel */}
      <motion.ul
        className="pointer-events-none absolute inset-x-0 top-1/2 select-none will-change-transform"
        style={{
          transform: wheelRotation,
          transformStyle: "preserve-3d",
          backfaceVisibility: "hidden",
        }}
      >
        {items.map((item, index) => (
          <WheelItem
            key={item.url}
            item={item}
            index={index}
            scrollPosition={scrollPosition}
            itemAngle={itemAngle}
            radius={radius}
            quarterCount={quarterCount}
            itemHeight={itemHeight}
            onItemClick={handleItemClick}
          />
        ))}
      </motion.ul>

      {/* Fade mask */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, var(--color-background) 0%, transparent 20%, transparent 80%, var(--color-background) 100%)",
        }}
      />
    </div>
  );
}

// Individual wheel item with reactive opacity/styling
function WheelItem({
  item,
  index,
  scrollPosition,
  itemAngle,
  radius,
  quarterCount,
  itemHeight,
  onItemClick,
}: {
  item: TOCItemType;
  index: number;
  scrollPosition: MotionValue<number>;
  itemAngle: number;
  radius: number;
  quarterCount: number;
  itemHeight: number;
  onItemClick: (index: number) => void;
}) {
  const opacity = useTransform(scrollPosition, (scroll) => {
    const distance = Math.abs(index - scroll);
    if (distance > quarterCount + 1) return 0;
    return Math.max(0, 1 - distance * 0.15);
  });

  const isActive = useTransform(scrollPosition, (scroll) => {
    return Math.abs(index - scroll) < 0.5;
  });

  // Track active state for styling
  const [active, setActive] = useState(false);
  useEffect(() => {
    return isActive.on("change", setActive);
  }, [isActive]);

  return (
    <motion.li
      className={cn(
        "pointer-events-auto absolute inset-x-0 flex items-center text-sm transition-colors",
        active ? "font-medium text-primary" : "text-muted-foreground",
      )}
      style={{
        height: itemHeight,
        top: -itemHeight / 2,
        transform: `rotateX(${-itemAngle * index}deg) translateZ(${radius}px)`,
        paddingInlineStart: getItemOffset(item.depth),
        opacity,
      }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onItemClick(index);
        }}
        className="truncate text-left transition-colors hover:text-foreground"
      >
        {item.title}
      </button>
    </motion.li>
  );
}
