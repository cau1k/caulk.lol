import { AnimatePresence, motion, useMotionValue, useSpring, useReducedMotion } from "motion/react";
import { type Ref, useImperativeHandle } from "react";

export type Position = { x: number; y: number; rotate: number };
export type PreviewControls = {
  move: (position: Position, jump: boolean) => void;
  reset: () => void;
};

export default function Preview({
  ref,
  initial,
  activePreviewImage,
  isPreviewVisible,
}: {
  ref: Ref<PreviewControls>;
  initial: Position;
  activePreviewImage: { id: string; src: string };
  isPreviewVisible: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const targetPreviewX = useMotionValue(initial.x);
  const targetPreviewY = useMotionValue(initial.y);
  const targetPreviewRotate = useMotionValue(initial.rotate);
  const previewX = useSpring(targetPreviewX, {
    stiffness: 90,
    damping: 22,
    mass: 1.15,
  });
  const previewY = useSpring(targetPreviewY, {
    stiffness: 90,
    damping: 22,
    mass: 1.15,
  });
  const previewRotate = useSpring(targetPreviewRotate, {
    stiffness: 70,
    damping: 18,
    mass: 1.1,
  });
  function setPosition(motion: Position) {
    targetPreviewX.set(motion.x);
    targetPreviewY.set(motion.y);
    targetPreviewRotate.set(motion.rotate);
  }

  function jumpPosition(motion: Position) {
    targetPreviewX.jump(motion.x);
    targetPreviewY.jump(motion.y);
    targetPreviewRotate.jump(motion.rotate);
    previewX.jump(motion.x);
    previewY.jump(motion.y);
    previewRotate.jump(motion.rotate);
  }

  useImperativeHandle(ref, () => ({
    move(position, jump) {
      if (jump) jumpPosition(position);
      else setPosition(position);
    },
    reset() {
      targetPreviewRotate.set(0);
    },
  }));
  if (reduceMotion) return null;
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-50 hidden h-28 w-52 overflow-hidden rounded-md border border-border/60 bg-background shadow-[0_16px_50px_rgb(0_0_0/0.22)] will-change-transform md:block motion-reduce:hidden"
      style={{ x: previewX, y: previewY, rotate: previewRotate }}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{
        opacity: isPreviewVisible ? 1 : 0,
        scale: isPreviewVisible ? 1 : 0.98,
      }}
      transition={{
        opacity: { duration: 0.16, ease: "easeOut" },
        scale: { duration: 0.16, ease: "easeOut" },
      }}
    >
      <AnimatePresence initial={false}>
        <motion.img
          key={`${activePreviewImage.id}:${activePreviewImage.src}`}
          src={activePreviewImage.src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          initial={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.98, filter: "blur(6px)" }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        />
      </AnimatePresence>
    </motion.div>
  );
}
